import { Bot, CircleUser, FolderKanban, LayoutDashboard, ServerNasIcon, Workflow } from "lucide-react";
import { Outlet } from "react-router";
import AgentOfflineBanner from "@/components/agent-offline-banner";
import Header from "./header";
import Sidebar, { SidebarNavLink } from "./sidebar";

function DashboardLayout() {
  return (
    <div className="bg-background flex min-h-dvh">
      <Sidebar>
        <nav className="min-h-0 flex-1 space-y-6 overflow-y-auto p-3">
          <div className="space-y-1">
            <p className="text-muted-foreground px-3 pb-2 text-xs font-medium tracking-widest uppercase">Workspace</p>
            <SidebarNavLink label="Dashboard" href="/" icon={LayoutDashboard} />
            <SidebarNavLink label="Projects" href="/projects" icon={FolderKanban} />
            <SidebarNavLink label="Dev Servers" href="/dev-servers" icon={ServerNasIcon} />
            <SidebarNavLink label="Workflows" href="/workflows" icon={Workflow} />
            <SidebarNavLink label="AI" href="/ai" icon={Bot} />
            <SidebarNavLink label="Git Accounts" href="/git-accounts" icon={CircleUser} />
          </div>
        </nav>
      </Sidebar>

      <div className="flex min-w-0 flex-1 flex-col">
        <Header />
        <AgentOfflineBanner />
        <main className="w-full min-w-0 flex-1 p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default DashboardLayout;
