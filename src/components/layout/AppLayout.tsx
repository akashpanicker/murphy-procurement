import { Outlet } from "react-router-dom";
import { Header } from "./Header";
import { Sidebar } from "./Sidebar";
import { MobileNav } from "./MobileNav";

export function AppLayout() {
  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <Header />
      <Sidebar />
      <main className="transition-[margin] duration-200 px-4 py-3 pb-16 md:pb-3 lg:ml-56 mt-0">
        <Outlet />
      </main>
      <MobileNav />
    </div>
  );
}
