import AgentOfflineBanner from "@/components/agent-offline-banner";
import { FolderKanban, LayoutDashboard, ServerNasIcon } from "lucide-react";
import { Outlet } from "react-router";
import Header from "./header";
import Sidebar, { SidebarNavLink } from "./siderbar";

function DashboardLayout() {
  return (
    <div className="bg-background flex h-dvh overflow-hidden">
      <Sidebar>
        <nav className="min-h-0 flex-1 space-y-6 overflow-y-auto p-3">
          <div className="space-y-1">
            <p className="text-muted-foreground px-3 pb-2 text-xs font-medium tracking-widest uppercase">Workspace</p>
            <SidebarNavLink label="Dashboard" href="/" icon={LayoutDashboard} />
            <SidebarNavLink label="Projects" href="/projects" icon={FolderKanban} />
            <SidebarNavLink label="Dev Servers" href="/dev-servers" icon={ServerNasIcon} />
          </div>
        </nav>
      </Sidebar>

      <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col">
        <Header />
        <AgentOfflineBanner />
        <main className="min-h-0 w-full min-w-0 flex-1 overflow-y-auto p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default DashboardLayout;
