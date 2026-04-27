import { createContext, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useMsal, useIsAuthenticated } from "@azure/msal-react";
import { InteractionStatus } from "@azure/msal-browser";
import { AuthUser, UserRole } from "../types/auth";
import { authService } from "../services/authService";
import api from "../services/api";

const AUTH_BYPASS = import.meta.env.VITE_AUTH_BYPASS === "true";

interface RoleOption {
  key: string;
  label: string;
}

interface AuthContextType {
  user: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  authError: string | null;
  accessibleScreens: string[];
  availableRoles: RoleOption[];
  login: (email?: string) => void;
  logout: () => void;
  hasRole: (...roles: UserRole[]) => boolean;
  hasScreenAccess: (screen: string) => boolean;
  getRoleLabel: (key: string) => string;
}

export const AuthContext = createContext<AuthContextType>({
  user: null,
  isLoading: true,
  isAuthenticated: false,
  authError: null,
  accessibleScreens: [],
  availableRoles: [],
  login: () => {},
  logout: () => {},
  hasRole: () => false,
  hasScreenAccess: () => false,
  getRoleLabel: (key) => key,
});

// ---------------------------------------------------------------------------
// Bypass auth provider (local dev without Azure AD)
// ---------------------------------------------------------------------------
function BypassAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [accessibleScreens, setAccessibleScreens] = useState<string[]>([]);
  const [availableRoles, setAvailableRoles] = useState<RoleOption[]>([]);

  const fetchScreens = useCallback(async () => {
    try {
      const res = await api.get<string[]>("/screen-access/my-screens");
      setAccessibleScreens(res.data);
    } catch {
      if (AUTH_BYPASS) {
        setAccessibleScreens(["/dashboard", "/upload", "/history", "/admin/users", "/admin/requester-mapping", "/admin/form-config", "/admin/workflow-config", "/admin/screen-access", "/admin/email-setup", "/reports/procurement"]);
      } else {
        setAccessibleScreens(["/dashboard"]);
      }
    }
  }, []);

  const fetchRoles = useCallback(async () => {
    try {
      const res = await api.get<RoleOption[]>("/roles/");
      setAvailableRoles(res.data);
    } catch {
      if (AUTH_BYPASS) {
        setAvailableRoles([
          { key: "ADMIN", label: "Admin" },
          { key: "MANAGER", label: "Manager" },
          { key: "REQUESTER", label: "Requester" },
          { key: "BUYER", label: "Buyer" },
          { key: "CONTRACTS", label: "Contracts" }
        ]);
      } else {
        setAvailableRoles([]);
      }
    }
  }, []);

  const getRoleLabel = useCallback(
    (key: string) => {
      const found = availableRoles.find((r) => r.key === key);
      return found ? found.label : key;
    },
    [availableRoles]
  );

  const login = useCallback(async (email?: string) => {
    if (!email) return;
    try {
      const res = await fetch(
        `${import.meta.env.VITE_API_URL || "/api"}/auth/dev-login`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email }),
        }
      );
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.detail || "Dev login failed");
      }
      const data = await res.json();
      sessionStorage.setItem("auth_token", data.access_token);
      const me = await authService.getMe();
      setUser(me);
    } catch (err) {
      sessionStorage.removeItem("auth_token");
      throw err;
    }
  }, []);

  const logout = useCallback(() => {
    sessionStorage.removeItem("auth_token");
    setUser(null);
    setAccessibleScreens([]);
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

  const hasScreenAccess = useCallback(
    (screen: string) => accessibleScreens.includes(screen),
    [accessibleScreens]
  );

  // On mount, try to restore session from existing token OR auto-login in dev
  useEffect(() => {
    const restore = async () => {
      const token = sessionStorage.getItem("auth_token");
      if (!token) {
        // Auto-login for local development if AUTH_BYPASS is true
        try {
          await login("admin@murphy.local");
          // Successfully logged in, screens/roles will be fetched by the other useEffect
        } catch (err) {
          console.error("Auto-login failed, using mock user:", err);
          // If backend is down, use a mock user so the UI can still be worked on
          setUser({
            id: 1,
            email: "admin@murphy.local",
            name: "Local Admin",
            role: UserRole.ADMIN,
            roles: [UserRole.ADMIN],
            manager_id: null,
            azure_ad_id: "mock-id",
            is_active: true,
            created_at: new Date().toISOString(),
          });
          setAccessibleScreens(["/dashboard", "/upload", "/history", "/admin/users", "/admin/requester-mapping", "/admin/form-config", "/admin/workflow-config", "/admin/screen-access", "/admin/email-setup", "/reports/procurement"]);
        } finally {
          setIsLoading(false);
        }
        return;
      }
      try {
        const me = await authService.getMe();
        setUser(me);
      } catch {
        sessionStorage.removeItem("auth_token");
        // Fallback to mock if restore fails in bypass mode
        if (AUTH_BYPASS) {
           setUser({
            id: 1,
            email: "admin@murphy.local",
            name: "Local Admin",
            role: UserRole.ADMIN,
            roles: [UserRole.ADMIN],
            manager_id: null,
            azure_ad_id: "mock-id",
            is_active: true,
            created_at: new Date().toISOString(),
          });
          setAccessibleScreens(["/dashboard", "/upload", "/history", "/admin/users", "/admin/requester-mapping", "/admin/form-config", "/admin/workflow-config", "/admin/screen-access", "/admin/email-setup", "/reports/procurement"]);
        }
      } finally {
        setIsLoading(false);
      }
    };
    restore();
  }, [login]);

  // Fetch accessible screens and roles whenever user changes
  useEffect(() => {
    if (user) {
      fetchScreens();
      fetchRoles();
    }
  }, [user, fetchScreens, fetchRoles]);

  return (
    <AuthContext.Provider
      value={{ user, isLoading, isAuthenticated: !!user, authError: null, accessibleScreens, availableRoles, login, logout, hasRole, hasScreenAccess, getRoleLabel }}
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
  const [accessibleScreens, setAccessibleScreens] = useState<string[]>([]);
  const [availableRoles, setAvailableRoles] = useState<RoleOption[]>([]);
  const isRefreshing = useRef(false);
  const tokenExpiresAt = useRef<number>(0);

  const fetchScreens = useCallback(async () => {
    try {
      const res = await api.get<string[]>("/screen-access/my-screens");
      setAccessibleScreens(res.data);
    } catch {
      setAccessibleScreens(["/dashboard"]);
    }
  }, []);

  const fetchRoles = useCallback(async () => {
    try {
      const res = await api.get<RoleOption[]>("/roles/");
      setAvailableRoles(res.data);
    } catch {
      setAvailableRoles([]);
    }
  }, []);

  const getRoleLabel = useCallback(
    (key: string) => {
      const found = availableRoles.find((r) => r.key === key);
      return found ? found.label : key;
    },
    [availableRoles]
  );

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
    setAccessibleScreens([]);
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

  const hasScreenAccess = useCallback(
    (screen: string) => accessibleScreens.includes(screen),
    [accessibleScreens]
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

  // Fetch accessible screens and roles whenever user changes
  useEffect(() => {
    if (user) {
      fetchScreens();
      fetchRoles();
    }
  }, [user, fetchScreens, fetchRoles]);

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
    <AuthContext.Provider value={{ user, isLoading, isAuthenticated: !!user, authError, accessibleScreens, availableRoles, login, logout, hasRole, hasScreenAccess, getRoleLabel }}>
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
