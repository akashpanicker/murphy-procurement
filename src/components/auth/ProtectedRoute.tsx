import { type ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { type UserRole } from "../../types/auth";
import { Loader } from "../common/Loader";

interface ProtectedRouteProps {
  children: ReactNode;
  roles?: UserRole[];
}

export function ProtectedRoute({ children, roles }: ProtectedRouteProps) {
  const { isLoading, isAuthenticated, user, hasRole } = useAuth();

  if (isLoading) {
    return <Loader />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  if (roles && roles.length > 0 && !hasRole(...roles)) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-center">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Access Denied</h2>
        <p className="text-gray-500">
          You do not have permission to view this page.
          {user && (
            <span className="block mt-1">
              Your current roles: <strong>{(user.roles?.length ? user.roles : [user.role]).join(", ")}</strong>.
            </span>
          )}
        </p>
      </div>
    );
  }

  return <>{children}</>;
}
