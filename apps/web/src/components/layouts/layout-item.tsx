import { cn } from "cn";
import type { ReactNode } from "react";
import { Link, useMatch } from "react-router";
import type { TLayoutItem } from "@deveye/shared";
import Logo from "@/components/logo";
import SidebarTerminals from "@/features/ai/terminal/sidebar-terminals";
import StartTerminal from "@/features/ai/terminal/start-terminal";
import TerminalToggle from "@/features/ai/terminal/terminal-toggle";
import ModFrame from "@/features/mods/mod-frame";
import { useTerminalDrawer } from "@/hooks/use-terminal-drawer";
import { useUiConfig } from "@/hooks/use-ui-config";
import CompactMenu from "./compact-menu";
import { SidebarNavItem, type TNavItem } from "./sidebar";
import StatusItem from "./status-item";
import WaitingTerminals from "./waiting-terminals";

type Props = {
  item: TLayoutItem;
  shape: "row" | "column" | "narrow";
  isAlone: boolean;
  items: TNavItem[];
  homeItem?: TNavItem;
  title?: ReactNode;
  breadcrumb?: ReactNode;
};

function LayoutItem({ item, shape, isAlone, items, homeItem, title, breadcrumb }: Props) {
  const { mods } = useUiConfig();
  const drawer = useTerminalDrawer();
  const projectId = useMatch({ path: "/projects/:projectId", end: false })?.params.projectId;
  const allItems = homeItem ? [homeItem, ...items] : items;

  if (item.startsWith("mod:")) {
    const mod = mods.find(({ id }) => item === `mod:${id}`);
    if (!mod) return null;

    return (
      <section
        data-ui="mod"
        data-mod={mod.id}
        aria-label={mod.title}
        style={shape === "row" ? { width: mod.width } : { height: isAlone ? "100%" : mod.height }}
        className={cn("flex shrink-0 flex-col", shape === "row" ? "h-full justify-center" : "w-full")}
      >
        <ModFrame mod={mod} className="min-h-0 w-full flex-1" />
      </section>
    );
  }

  switch (item) {
    case "space":
      return <div className="flex-1" />;
    case "logo":
      return (
        <Link
          to="/"
          aria-label="DevEye"
          className={cn("flex shrink-0 items-center gap-2 font-semibold", shape === "column" ? "h-14 px-5" : "px-2")}
        >
          <Logo className="size-7" />
          {shape !== "narrow" && "DevEye"}
        </Link>
      );
    case "menu":
      if (shape === "column") {
        return (
          <nav data-ui="menu" className="min-h-40 flex-1 space-y-1 overflow-y-auto p-3">
            {homeItem && <SidebarNavItem item={homeItem} />}
            {title}
            {items.map((navItem) => (
              <SidebarNavItem key={navItem.href} item={navItem} />
            ))}
          </nav>
        );
      }
      return (
        <div className={shape === "row" ? "min-w-0 overflow-x-auto" : "min-h-0 overflow-y-auto"}>
          <CompactMenu items={allItems} isVertical={shape === "narrow"} />
        </div>
      );
    case "breadcrumb":
      return breadcrumb && <div className="min-w-0 px-2">{breadcrumb}</div>;
    case "terminals":
      if (shape === "column") return <SidebarTerminals />;
      return (
        <div className={cn("flex shrink-0 items-center gap-1", shape === "narrow" && "flex-col")}>
          <TerminalToggle />
          <StartTerminal projectId={projectId} onStarted={drawer.show} />
        </div>
      );
    case "waiting":
      return <WaitingTerminals />;
    default:
      return (
        <div className={cn("flex items-center gap-1 empty:hidden", shape !== "row" && "flex-wrap px-2 py-1")}>
          <StatusItem item={item as Parameters<typeof StatusItem>[0]["item"]} />
        </div>
      );
  }
}

export default LayoutItem;
