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
import { COMMAND_ICONS } from "@/features/customize/command-icons";
import { useUiConfig } from "@/hooks/use-ui-config";
import { arrangeItems } from "@/utils/arrange-items";
import AppShell from "./app-shell";
import type { TNavItem } from "./sidebar";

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
  const { config, mods } = useUiConfig();
  const pages = arrangeItems(HOME_PAGES, config.sidebar).map((page) => NAVIGATION[page]);
  const modPages = mods
    .filter(({ place }) => place === "page")
    .map(({ id, title, icon }) => ({ label: title, href: `/mods/${id}`, icon: COMMAND_ICONS[icon] }));

  return (
    <AppShell items={[...pages, ...modPages]}>
      <Outlet />
    </AppShell>
  );
}

export default DashboardLayout;
