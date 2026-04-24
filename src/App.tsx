import { BrowserRouter, Routes, Route } from "react-router-dom";
import { MsalProvider } from "@azure/msal-react";
import {
  PublicClientApplication,
  EventType,
  type AuthenticationResult,
} from "@azure/msal-browser";
import { AuthProvider } from "./store/AuthContext";
import { AppProvider } from "./store/AppContext";
import { ProtectedRoute } from "./components/auth/ProtectedRoute";
import { AppLayout } from "./components/layout/AppLayout";
import { UserRole } from "./types/auth";
import { Login } from "./pages/Login";
import { Dashboard } from "./pages/Dashboard";
import { RequesterDashboard } from "./pages/RequesterDashboard";
import { RequesterUpload } from "./pages/RequesterUpload";
import { RequesterHistory } from "./pages/RequesterHistory";
import { UserManagement } from "./pages/UserManagement";
import { RequesterMapping } from "./pages/RequesterMapping";
import { WorkflowView } from "./pages/WorkflowView";
import { WorkflowConfig } from "./pages/WorkflowConfig";
import { FormConfig } from "./pages/FormConfig";
import { NotFound } from "./pages/NotFound";
import { TaskAction } from "./pages/TaskAction";
import { decodeEnv } from "./utils/env";
import { useAuth } from "./hooks/useAuth";

function DashboardPage() {
  const { user } = useAuth();
  // Show requester dashboard only if user has ONLY the REQUESTER role
  const userRoles = user?.roles?.length ? user.roles : user?.role ? [user.role] : [];
  const isRequesterOnly = userRoles.length === 1 && userRoles[0] === UserRole.REQUESTER;
  if (isRequesterOnly) {
    return <RequesterDashboard />;
  }
  return <Dashboard />;
}

const AUTH_BYPASS = import.meta.env.VITE_AUTH_BYPASS === "true";

const msalConfig = {
  auth: {
    clientId: decodeEnv("VITE_AZURE_CLIENT_ID"),
    authority: `https://login.microsoftonline.com/${decodeEnv("VITE_AZURE_TENANT_ID") || "common"}`,
    redirectUri: import.meta.env.VITE_AZURE_REDIRECT_URI || window.location.origin,
    navigateToLoginRequestUrl: true,
  },
  cache: {
    cacheLocation: "localStorage" as const,
    storeAuthStateInCookie: true,
  },
};

const msalInstance = new PublicClientApplication(msalConfig);

msalInstance.initialize().then(() => {
  msalInstance.handleRedirectPromise().then((response: AuthenticationResult | null) => {
    if (response) {
      msalInstance.setActiveAccount(response.account);
      localStorage.setItem("auth_token", response.idToken);
    } else {
      const accounts = msalInstance.getAllAccounts();
      if (accounts.length > 0) {
        msalInstance.setActiveAccount(accounts[0]);
      }
    }
  });
});

msalInstance.addEventCallback((event) => {
  if (
    event.eventType === EventType.LOGIN_SUCCESS &&
    event.payload
  ) {
    const result = event.payload as AuthenticationResult;
    msalInstance.setActiveAccount(result.account);
  }
});

function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Login />} />

        <Route
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          {/* Dashboard: RequesterDashboard for REQUESTER, Dashboard for others */}
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/upload" element={<RequesterUpload />} />
          <Route path="/history" element={<RequesterHistory />} />
          <Route path="/workflow/:id" element={<WorkflowView />} />

          {/* Admin routes */}
          <Route
            path="/admin/users"
            element={
              <ProtectedRoute roles={[UserRole.ADMIN]}>
                <UserManagement />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/requester-mapping"
            element={
              <ProtectedRoute roles={[UserRole.ADMIN, UserRole.CONTRACTS, UserRole.BUYER, UserRole.REQUESTER_APPROVER, UserRole.VENDOR, UserRole.COST_CONTROLLER, UserRole.GOVERNANCE]}>
                <RequesterMapping />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/workflow-config"
            element={
              <ProtectedRoute roles={[UserRole.ADMIN, UserRole.CONTRACTS, UserRole.BUYER, UserRole.REQUESTER_APPROVER, UserRole.VENDOR, UserRole.COST_CONTROLLER, UserRole.GOVERNANCE]}>
                <WorkflowConfig />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/form-config"
            element={
              <ProtectedRoute roles={[UserRole.ADMIN, UserRole.CONTRACTS, UserRole.BUYER, UserRole.REQUESTER_APPROVER, UserRole.VENDOR, UserRole.COST_CONTROLLER, UserRole.GOVERNANCE]}>
                <FormConfig />
              </ProtectedRoute>
            }
          />
        </Route>

        <Route path="/task-action" element={<TaskAction />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}

export default function App() {
  if (AUTH_BYPASS) {
    return (
      <AuthProvider>
        <AppProvider>
          <AppRoutes />
        </AppProvider>
      </AuthProvider>
    );
  }

  return (
    <MsalProvider instance={msalInstance}>
      <AuthProvider>
        <AppProvider>
          <AppRoutes />
        </AppProvider>
      </AuthProvider>
    </MsalProvider>
  );
}
