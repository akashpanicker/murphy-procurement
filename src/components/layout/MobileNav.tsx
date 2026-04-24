import { NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Upload,
  Clock,
  Users,
  Settings,
} from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { UserRole } from "../../types/auth";
import { classNames } from "../../utils/helpers";

interface MobileNavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const REQUESTER_MOBILE_NAV: MobileNavItem[] = [
  { to: "/dashboard", label: "Home", icon: LayoutDashboard },
  { to: "/upload", label: "New", icon: Upload },
  { to: "/history", label: "History", icon: Clock },
];

const ADMIN_MOBILE_NAV: MobileNavItem[] = [
  { to: "/dashboard", label: "Home", icon: LayoutDashboard },
  { to: "/upload", label: "New", icon: Upload },
  { to: "/admin/users", label: "Users", icon: Users },
  { to: "/admin/workflow-config", label: "Config", icon: Settings },
];

export function MobileNav() {
  const { hasRole, isAuthenticated } = useAuth();

  if (!isAuthenticated) return null;

  const items = hasRole(UserRole.ADMIN, UserRole.MANAGER)
    ? ADMIN_MOBILE_NAV
    : REQUESTER_MOBILE_NAV;

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-gray-200 bg-white shadow-lg md:hidden"
      style={{ minHeight: 56 }}
    >
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            classNames(
              "flex flex-1 flex-col items-center justify-center gap-0.5 py-2 text-xs",
              isActive ? "text-blue-600" : "text-gray-500"
            )
          }
        >
          <item.icon className="h-5 w-5" />
          <span>{item.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
