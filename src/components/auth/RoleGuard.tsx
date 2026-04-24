import { type ReactNode } from "react";
import { useAuth } from "../../hooks/useAuth";
import { type UserRole } from "../../types/auth";

interface RoleGuardProps {
  roles: UserRole[];
  children: ReactNode;
}

export function RoleGuard({ roles, children }: RoleGuardProps) {
  const { hasRole } = useAuth();

  if (!hasRole(...roles)) {
    return null;
  }

  return <>{children}</>;
}
