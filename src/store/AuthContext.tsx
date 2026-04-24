import { createContext, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useMsal, useIsAuthenticated } from "@azure/msal-react";
import { InteractionStatus } from "@azure/msal-browser";
import { AuthUser, UserRole } from "../types/auth";
import { authService } from "../services/authService";

const AUTH_BYPASS = import.meta.env.VITE_AUTH_BYPASS === "true";

interface AuthContextType {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  authError: string | null;
  login: (email?: string) => void;
  logout: () => void;
  hasRole: (...roles: UserRole[]) => boolean;
}

export const AuthContext = createContext<AuthContextType>({
  user: null,
  isLoading: true,
  isAuthenticated: false,
  authError: null,
  login: () => {},
  logout: () => {},
  hasRole: () => false,
});

// ---------------------------------------------------------------------------
// Bypass auth provider (local dev without Azure AD)
// ---------------------------------------------------------------------------
function BypassAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const mockUser: AuthUser = {
    id: 1,
    email: "admin@example.com",
    name: "Local Admin",
    role: UserRole.ADMIN,
    roles: [UserRole.ADMIN],
    manager_id: null,
    azure_ad_id: "mock-id",
    is_active: true,
    created_at: new Date().toISOString(),
  };

  const login = useCallback(async (email?: string) => {
    // If no email provided, use mock admin
    const targetEmail = email || "admin@example.com";
    
    try {
      const res = await fetch(
        `${import.meta.env.VITE_API_URL || "/api"}/auth/dev-login`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: targetEmail }),
        }
      ).catch(() => null); // Catch network errors if backend is down

      if (res && res.ok) {
        const data = await res.json();
        sessionStorage.setItem("auth_token", data.access_token);
        const me = await authService.getMe();
        setUser(me);
      } else {
        // Fallback to mock user if backend is down or returns error
        console.warn("Backend not available, using mock user");
        setUser(mockUser);
        sessionStorage.setItem("auth_token", "mock-token");
      }
    } catch (err) {
      console.warn("Dev login failed, falling back to mock:", err);
      setUser(mockUser);
      sessionStorage.setItem("auth_token", "mock-token");
    }
  }, []);

  const logout = useCallback(() => {
    sessionStorage.removeItem("auth_token");
    setUser(null);
  }, []);

  const hasRole = useCallback(
    (...roles: UserRole[]) => {
      if (!user) return false;
      const userRoles = user.roles?.length ? user.roles : [user.role];
      if (userRoles.includes(UserRole.ADMIN)) return true;
      return roles.some((r) => userRoles.includes(r));
    },
    [user]
  );

  // On mount, try to restore session from existing token
  useEffect(() => {
    const restore = async () => {
      const token = sessionStorage.getItem("auth_token");
      if (!token) {
        setIsLoading(false);
        return;
      }

      if (token === "mock-token") {
        setUser(mockUser);
        setIsLoading(false);
        return;
      }

      try {
        const me = await authService.getMe();
        setUser(me);
      } catch {
        // If it was a real token but backend is gone, use mock
        setUser(mockUser);
      } finally {
        setIsLoading(false);
      }
    };
    restore();
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, isLoading, isAuthenticated: !!user, authError: null, login, logout, hasRole }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// ---------------------------------------------------------------------------
// Standard MSAL auth provider — silent SSO + redirect fallback
// ---------------------------------------------------------------------------
const TOKEN_REFRESH_INTERVAL = 50 * 60 * 1000; // 50 minutes
const TOKEN_EXPIRY_BUFFER = 10 * 60 * 1000; // 10 minutes

function MsalAuthProvider({ children }: { children: ReactNode }) {
  const { instance, accounts, inProgress } = useMsal();
  const isAuthenticated = useIsAuthenticated();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const isRefreshing = useRef(false);
  const tokenExpiresAt = useRef<number>(0);

  // Silently acquire a token (or refresh it) — stores idToken for backend
  const acquireTokenSilently = useCallback(
    async (forceRefresh = false) => {
      if (isRefreshing.current) return null;
      isRefreshing.current = true;
      try {
        const account = instance.getActiveAccount() || accounts[0];
        if (!account) return null;

        const response = await instance.acquireTokenSilent({
          scopes: ["User.Read"],
          account,
          forceRefresh,
        });

        // Use idToken (audience = our client_id) instead of accessToken
        // (which targets Microsoft Graph and can't be verified by our backend)
        localStorage.setItem("auth_token", response.idToken);
        tokenExpiresAt.current = response.expiresOn
          ? response.expiresOn.getTime()
          : Date.now() + 60 * 60 * 1000;

        return response;
      } catch {
        return null;
      } finally {
        isRefreshing.current = false;
      }
    },
    [instance, accounts]
  );

  // Login: try ssoSilent first, fall back to redirect
  const login = useCallback(async () => {
    setAuthError(null);
    try {
      const response = await instance.ssoSilent({ scopes: ["User.Read"] });
      instance.setActiveAccount(response.account);
      localStorage.setItem("auth_token", response.idToken);
      const me = await authService.getMe();
      setUser(me);
    } catch (err) {
      // Check if it's an MSAL interaction_required — fall back to redirect
      const needsInteraction =
        err instanceof Error &&
        (err.message.includes("interaction_required") ||
          err.message.includes("login_required") ||
          err.message.includes("consent_required") ||
          err.name === "BrowserAuthError");

      if (needsInteraction || !(err instanceof Error)) {
        instance.loginRedirect({ scopes: ["User.Read"] });
      } else {
        setAuthError("You are not authorized to access this application. Please contact your administrator.");
        localStorage.removeItem("auth_token");
      }
    }
  }, [instance]);

  const logout = useCallback(() => {
    localStorage.removeItem("auth_token");
    setUser(null);
    setAuthError(null);
    instance.logoutRedirect({ postLogoutRedirectUri: window.location.origin });
  }, [instance]);

  const hasRole = useCallback(
    (...roles: UserRole[]) => {
      if (!user) return false;
      const userRoles = user.roles?.length ? user.roles : [user.role];
      if (userRoles.includes(UserRole.ADMIN)) return true;
      return roles.some((r) => userRoles.includes(r));
    },
    [user]
  );

  // On mount / when auth state changes: restore session
  useEffect(() => {
    const restoreSession = async () => {
      if (inProgress !== InteractionStatus.None) return;

      if (!isAuthenticated) {
        setIsLoading(false);
        return;
      }

      try {
        const response = await acquireTokenSilently();
        if (response) {
          const me = await authService.getMe();
          setUser(me);
        }
      } catch {
        localStorage.removeItem("auth_token");
        setAuthError("You are not authorized to access this application. Please contact your administrator.");
      } finally {
        setIsLoading(false);
      }
    };

    restoreSession();
  }, [isAuthenticated, inProgress, acquireTokenSilently]);

  // Auto-refresh token every 50 minutes
  useEffect(() => {
    if (!isAuthenticated) return;

    const interval = setInterval(() => {
      acquireTokenSilently(true);
    }, TOKEN_REFRESH_INTERVAL);

    return () => clearInterval(interval);
  }, [isAuthenticated, acquireTokenSilently]);

  // Refresh token when tab becomes visible or gains focus (if near expiry)
  useEffect(() => {
    if (!isAuthenticated) return;

    const handleVisibility = () => {
      if (document.visibilityState !== "visible") return;
      const timeUntilExpiry = tokenExpiresAt.current - Date.now();
      if (timeUntilExpiry < TOKEN_EXPIRY_BUFFER) {
        acquireTokenSilently(true);
      }
    };

    const handleFocus = () => {
      const timeUntilExpiry = tokenExpiresAt.current - Date.now();
      if (timeUntilExpiry < TOKEN_EXPIRY_BUFFER) {
        acquireTokenSilently(true);
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("focus", handleFocus);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("focus", handleFocus);
    };
  }, [isAuthenticated, acquireTokenSilently]);

  return (
    <AuthContext.Provider value={{ user, isLoading, isAuthenticated: !!user, authError, login, logout, hasRole }}>
      {children}
    </AuthContext.Provider>
  );
}

// ---------------------------------------------------------------------------
// Exported provider – picks the right implementation based on env flag
// ---------------------------------------------------------------------------
export function AuthProvider({ children }: { children: ReactNode }) {
  if (AUTH_BYPASS) {
    return <BypassAuthProvider>{children}</BypassAuthProvider>;
  }
  return <MsalAuthProvider>{children}</MsalAuthProvider>;
}
