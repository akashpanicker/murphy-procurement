import { useContext } from "react";
import { Menu, LogOut } from "lucide-react";
import { useAuth } from "../../hooks/useAuth";
import { AppContext } from "../../store/AppContext";
import { getInitials } from "../../utils/helpers";

export function Header() {
  const { user, logout } = useAuth();
  const { sidebarOpen, setSidebarOpen } = useContext(AppContext);

  return (
    <header className="sticky top-0 z-30 flex h-12 items-center justify-between border-b border-gray-200 bg-white px-4 shadow-sm">
      <div className="flex items-center gap-2">
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="rounded-md p-1 text-gray-500 hover:text-gray-900 lg:hidden"
          aria-label="Toggle sidebar"
        >
          <Menu className="h-5 w-5" />
        </button>
        <img src={import.meta.env.BASE_URL + "murphy-logo.png"} alt="Murphy" className="h-8 w-auto" />
        <span className="text-lg font-bold text-blue-600">FlowAgent</span>
      </div>

      {user && (
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-600 text-xs font-medium text-white">
            {getInitials(user.name)}
          </div>
          <span className="hidden text-sm text-gray-600 sm:inline">{user.name}</span>
          <button
            onClick={logout}
            className="rounded-md p-1 text-gray-500 hover:text-gray-900 transition-colors"
            aria-label="Logout"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      )}
    </header>
  );
}
