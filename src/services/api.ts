import axios from "axios";
import { PublicClientApplication } from "@azure/msal-browser";
import { decodeEnv } from "../utils/env";

const AUTH_BYPASS = import.meta.env.VITE_AUTH_BYPASS === "true";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "/api",
  headers: {
    "Content-Type": "application/json",
  },
});

// Build a lightweight MSAL instance for token refresh in interceptor
let msalForRefresh: PublicClientApplication | null = null;
if (!AUTH_BYPASS) {
  const clientId = decodeEnv("VITE_AZURE_CLIENT_ID");
  const tenantId = decodeEnv("VITE_AZURE_TENANT_ID");
  if (clientId) {
    msalForRefresh = new PublicClientApplication({
      auth: {
        clientId,
        authority: `https://login.microsoftonline.com/${tenantId || "common"}`,
        redirectUri: import.meta.env.VITE_AZURE_REDIRECT_URI || window.location.origin,
      },
      cache: {
        cacheLocation: "localStorage",
        storeAuthStateInCookie: true,
      },
    });
    msalForRefresh.initialize();
  }
}

// Auth interceptor - adds Bearer token
api.interceptors.request.use((config) => {
  // In bypass mode, prefer sessionStorage (dev-login token) over localStorage (stale Azure AD token)
  const token = AUTH_BYPASS
    ? sessionStorage.getItem("auth_token")
    : localStorage.getItem("auth_token") || sessionStorage.getItem("auth_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor - handle 401 with silent refresh
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Attempt silent token refresh on 401 (only once per request)
    if (
      error.response?.status === 401 &&
      !originalRequest._retried &&
      msalForRefresh
    ) {
      originalRequest._retried = true;

      try {
        const account = msalForRefresh.getActiveAccount() ||
          msalForRefresh.getAllAccounts()[0];
        if (account) {
          const response = await msalForRefresh.acquireTokenSilent({
            scopes: ["User.Read"],
            account,
            forceRefresh: true,
          });
          localStorage.setItem("auth_token", response.idToken);
          originalRequest.headers.Authorization = `Bearer ${response.idToken}`;
          return api(originalRequest);
        }
      } catch {
        // Silent refresh failed — redirect to login
      }
    }

    // Don't force-reload on 401 for /auth/ endpoints — let AuthContext handle it
    if (error.response?.status === 401) {
      const url = originalRequest?.url || "";
      if (!url.includes("/auth/")) {
        if (AUTH_BYPASS) {
          sessionStorage.removeItem("auth_token");
        } else {
          localStorage.removeItem("auth_token");
          sessionStorage.removeItem("auth_token");
        }
        window.location.href = "/";
      }
    }

    return Promise.reject(error);
  }
);

export default api;
