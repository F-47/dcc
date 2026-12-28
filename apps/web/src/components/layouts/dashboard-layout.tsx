import {
  Bot,
  Cable,
  ChartColumn,
  CircleUser,
  FolderKanban,
  LayoutDashboard,
  ListOrdered,
  Plug,
  ServerNasIcon,
  Settings,
  Sparkles,
  Workflow,
} from "lucide-react";
import { Outlet } from "react-router";
import SidebarTerminals from "@/features/ai/terminal/sidebar-terminals";
import TerminalDrawerSpacer from "@/features/ai/terminal/terminal-drawer-spacer";
import AgentOfflineBanner from "./agent-offline-banner";
import Header from "./header";
import Sidebar, { SidebarNavItem, SidebarNavLink } from "./sidebar";

const AI_NAV = {
  label: "AI",
  href: "/ai",
  icon: Bot,
  children: [
    { label: "AI Overview", href: "/ai", icon: LayoutDashboard },
    { label: "Skills", href: "/ai/skills", icon: Sparkles },
    { label: "Subagents", href: "/ai/subagents", icon: Bot },
    { label: "Workflows", href: "/ai/workflows", icon: ListOrdered },
    { label: "MCP servers", href: "/ai/mcp", icon: Plug },
  ],
};

function DashboardLayout() {
  const navigation = (
    <>
      <nav className="min-h-0 flex-1 overflow-y-auto p-3">
        <div className="space-y-1">
          <SidebarNavLink label="Dashboard" href="/" icon={LayoutDashboard} />
          <SidebarNavLink label="Projects" href="/projects" icon={FolderKanban} />
          <SidebarNavLink label="Stats" href="/stats" icon={ChartColumn} />
          <SidebarNavLink label="Dev Servers" href="/dev-servers" icon={ServerNasIcon} />
          <SidebarNavLink label="SSH" href="/ssh" icon={Cable} />
          <SidebarNavLink label="Workflows" href="/workflows" icon={Workflow} />
          <SidebarNavItem item={AI_NAV} />
          <SidebarNavLink label="Git Accounts" href="/git-accounts" icon={CircleUser} />
          <SidebarNavLink label="Settings" href="/settings" icon={Settings} />
        </div>
      </nav>
      <SidebarTerminals />
    </>
  );

  return (
    <div className="bg-background flex min-h-[calc(100dvh-var(--status-bar-height))]">
      <Sidebar>{navigation}</Sidebar>

      <div className="flex min-w-0 flex-1 flex-col">
        <Header sidebar={navigation} />
        <AgentOfflineBanner />
        <main className="w-full min-w-0 flex-1 p-4 sm:p-8">
          <Outlet />
        </main>
        <TerminalDrawerSpacer />
      </div>
    </div>
  );
}

export default DashboardLayout;
