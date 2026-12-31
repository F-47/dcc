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
import { Outlet, useLocation, useSearchParams } from "react-router";
import { HOME_PAGES, type THomePage } from "@deveye/shared";
import { toModNavItem } from "@/features/mods/mod-places";
import ModView from "@/features/mods/mod-view";
import { useUiConfig } from "@/hooks/use-ui-config";
import { arrangeItems } from "@/utils/arrange-items";
import AppShell from "./app-shell";
import type { TNavItem } from "./sidebar";

const NAVIGATION: Record<THomePage, TNavItem> = {
  dashboard: { label: "Dashboard", href: "/", icon: LayoutDashboard },
  projects: { label: "Projects", href: "/projects", icon: FolderKanban },
  stats: { label: "Stats", href: "/stats", icon: ChartColumn },
  "dev-servers": { label: "Dev Servers", href: "/dev-servers", icon: ServerNasIcon },
  ssh: { label: "SSH Servers", href: "/ssh", icon: Cable },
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
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const replacement = mods.find(({ replaces }) => replaces && NAVIGATION[replaces].href === pathname);
  const modPages = mods
    .filter(({ place, replaces }) => place === "page" && !replaces)
    .map((mod) => toModNavItem(mod, "/mods"));

  return (
    <AppShell items={[...pages, ...modPages]}>
      {replacement && !params.has("original") ? <ModView key={replacement.id} mod={replacement} /> : <Outlet />}
    </AppShell>
  );
}

export default DashboardLayout;
