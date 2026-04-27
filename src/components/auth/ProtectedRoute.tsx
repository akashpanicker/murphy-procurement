import { type ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { type UserRole } from "../../types/auth";
import { Loader } from "../common/Loader";

interface ProtectedRouteProps {
  children: ReactNode;
  roles?: UserRole[];
  screen?: string;
}

export function ProtectedRoute({ children, roles, screen }: ProtectedRouteProps) {
  const { isLoading, isAuthenticated, user, hasRole, hasScreenAccess, getRoleLabel } = useAuth();

  if (isLoading) {
    return <Loader />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  // Screen-based access check (DB-driven)
  if (screen && !hasScreenAccess(screen)) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-center">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Access Denied</h2>
        <p className="text-gray-500">
          You do not have permission to view this page.
          {user && (
            <span className="block mt-1">
              Your current roles: <strong>{(user.roles?.length ? user.roles : [user.role]).map(getRoleLabel).join(", ")}</strong>.
            </span>
          )}
        </p>
      </div>
    );
  }

  // Legacy role-based check (for backward compat)
  if (roles && roles.length > 0 && !hasRole(...roles)) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-center">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Access Denied</h2>
        <p className="text-gray-500">
          You do not have permission to view this page.
          {user && (
            <span className="block mt-1">
              Your current roles: <strong>{(user.roles?.length ? user.roles : [user.role]).map(getRoleLabel).join(", ")}</strong>.
            </span>
          )}
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
