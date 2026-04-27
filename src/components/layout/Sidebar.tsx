import { useContext } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { LayoutDashboard, Users, Link, FileSliders, Settings, BarChart3, Shield, Mail } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { AppContext } from "../../store/AppContext";
import { classNames } from "../../utils/helpers";

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface NavGroup {
  label?: string;
  items: NavItem[];
}

const ALL_NAV_GROUPS: NavGroup[] = [
  {
    items: [{ to: "/dashboard", label: "Procurement Dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Administration",
    items: [
      { to: "/admin/users", label: "Users", icon: Users },
      { to: "/admin/requester-mapping", label: "Requester Mapping", icon: Link },
      { to: "/admin/workflow-config", label: "Workflow Config", icon: Settings },
      { to: "/admin/form-config", label: "Form Config", icon: FileSliders },
      { to: "/admin/screen-access", label: "Screen Access", icon: Shield },
      { to: "/admin/email-setup", label: "Email Setup", icon: Mail },
    ],
  },
  {
    label: "Dashboard",
    items: [
      { to: "/reports/procurement", label: "Procurement Report", icon: BarChart3 },
    ],
  },
];

export function Sidebar() {
  const { user, accessibleScreens } = useAuth();
  const { sidebarOpen, setSidebarOpen } = useContext(AppContext);
  const location = useLocation();

  if (!user) return null;

  // Filter nav groups based on accessible screens from context
  const filteredGroups: NavGroup[] = [];
  for (const group of ALL_NAV_GROUPS) {
    const filteredItems = group.items.filter((item) =>
      accessibleScreens.includes(item.to)
    );
    if (filteredItems.length > 0) {
      filteredGroups.push({ ...group, items: filteredItems });
    }
  }

  return (
    <>
      {sidebarOpen && <div className="fixed inset-0 z-40 bg-black/30 lg:hidden" onClick={() => setSidebarOpen(false)} />}
      <aside
        className={classNames(
          "fixed left-0 top-12 z-40 h-[calc(100vh-3rem)] w-56 border-r border-gray-200 bg-white transition-transform duration-200",
          sidebarOpen ? "translate-x-0" : "-translate-x-full",
          "lg:translate-x-0",
        )}
      >
        <div className="flex h-full flex-col justify-between">
          <nav className="flex flex-col gap-1 p-3 overflow-y-auto">
            {filteredGroups.map((group, gi) => (
              <div key={gi}>
                {group.label && <p className="mt-4 mb-1 px-3 text-[10px] font-semibold uppercase tracking-wider text-gray-400">{group.label}</p>}
                {group.items.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive }) => {
                      const active = isActive || (item.to === "/dashboard" && location.pathname === "/upload");
                      return classNames(
                        "flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap",
                        active ? "bg-blue-50 text-blue-700" : "text-gray-600 hover:bg-gray-100 hover:text-gray-900",
                      );
                    }}
                  >
                    <item.icon className="h-4 w-4 flex-shrink-0" />
                    {item.label}
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>
          <div className="border-t border-gray-200 p-3">
            <div className="flex items-center justify-between">
              <img src={import.meta.env.BASE_URL + "bizmetric-logo.png"} alt="Bizmetric" className="h-7 w-auto opacity-70" />
              <div className="flex flex-col items-end text-xs font-semibold text-gray-500">
                <span>v2.2.0</span>
                <a href="https://www.bizmetric.com/" target="_blank" rel="noopener noreferrer" className="hover:text-blue-600 transition-colors">
                  bizmetric.com
                </a>
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
