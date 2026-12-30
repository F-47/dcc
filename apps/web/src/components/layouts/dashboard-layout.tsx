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
  Terminal,
  Workflow,
} from "lucide-react";
import { Outlet } from "react-router";
import { HOME_PAGES, type THomePage } from "@deveye/shared";
import SidebarTerminals from "@/features/ai/terminal/sidebar-terminals";
import TerminalDrawerSpacer from "@/features/ai/terminal/terminal-drawer-spacer";
import { useUiConfig } from "@/hooks/use-ui-config";
import { arrangeItems } from "@/utils/arrange-items";
import AgentOfflineBanner from "./agent-offline-banner";
import Header from "./header";
import Sidebar, { SidebarNavItem, type TNavItem } from "./sidebar";

const NAVIGATION: Record<THomePage, TNavItem> = {
  dashboard: { label: "Dashboard", href: "/", icon: LayoutDashboard },
  projects: { label: "Projects", href: "/projects", icon: FolderKanban },
  stats: { label: "Stats", href: "/stats", icon: ChartColumn },
  "dev-servers": { label: "Dev Servers", href: "/dev-servers", icon: ServerNasIcon },
  ssh: { label: "SSH", href: "/ssh", icon: Cable },
  aliases: { label: "Commands", href: "/aliases", icon: Terminal },
  workflows: { label: "Workflows", href: "/workflows", icon: Workflow },
  ai: {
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
  },
  "git-accounts": { label: "Git Accounts", href: "/git-accounts", icon: CircleUser },
  settings: { label: "Settings", href: "/settings", icon: Settings },
};

function DashboardLayout() {
  const { config } = useUiConfig();

  const navigation = (
    <>
      <nav className="min-h-0 flex-1 overflow-y-auto p-3">
        <div className="space-y-1">
          {arrangeItems(HOME_PAGES, config.sidebar).map((page) => (
            <SidebarNavItem key={page} item={NAVIGATION[page]} />
          ))}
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
