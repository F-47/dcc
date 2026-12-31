import type { ReactNode } from "react";
import { useLocation } from "react-router";
import SidebarTerminals from "@/features/ai/terminal/sidebar-terminals";
import TerminalDrawerSpacer from "@/features/ai/terminal/terminal-drawer-spacer";
import FloatingMods from "@/features/mods/floating-mods";
import ModWidgets from "@/features/mods/mod-widgets";
import { useCustomLayout } from "@/hooks/use-custom-layout";
import { useUiConfig } from "@/hooks/use-ui-config";
import AgentOfflineBanner from "./agent-offline-banner";
import CompactNav from "./compact-nav";
import Header from "./header";
import LayoutBars from "./layout-bars";
import Sidebar, { SidebarNavItem, type TNavItem } from "./sidebar";

type Props = {
  items: TNavItem[];
  homeItem?: TNavItem;
  sidebarTitle?: ReactNode;
  breadcrumb?: ReactNode;
  children: ReactNode;
};

function AppShell({ items, homeItem, sidebarTitle, breadcrumb, children }: Props) {
  const { navigation = "sidebar" } = useUiConfig().config;
  const compactItems = homeItem ? [homeItem, ...items] : items;
  const { pathname } = useLocation();
  const isTop = navigation === "top";
  const layout = useCustomLayout();

  const page = (
    <main data-ui="content" data-page={pathname} className="w-full min-w-0 flex-1 p-4 sm:p-8">
      {children}
    </main>
  );

  if (layout) {
    return (
      <>
        <LayoutBars bars={layout} items={items} homeItem={homeItem} title={sidebarTitle} breadcrumb={breadcrumb} />
        <div className="flex min-h-[calc(100dvh-var(--status-bar-height))] flex-col pt-(--header-height) pr-(--aside-width) pl-(--navigation-width)">
          <AgentOfflineBanner />
          {page}
          <TerminalDrawerSpacer />
        </div>
        <FloatingMods />
      </>
    );
  }

  const sidebar = (
    <>
      {homeItem && (
        <div className="border-border shrink-0 border-b p-3">
          <SidebarNavItem item={homeItem} />
        </div>
      )}
      <nav data-ui="menu" className="min-h-0 flex-1 overflow-y-auto p-3">
        <div className="space-y-1">
          {sidebarTitle}
          {items.map((item) => (
            <SidebarNavItem key={item.href} item={item} />
          ))}
        </div>
      </nav>
      <ModWidgets />
      <SidebarTerminals />
    </>
  );

  return (
    <div className="flex min-h-[calc(100dvh-var(--status-bar-height))]">
      {navigation === "sidebar" && <Sidebar>{sidebar}</Sidebar>}
      {navigation === "icons" && <CompactNav items={compactItems} isVertical />}

      <div className="flex min-w-0 flex-1 flex-col">
        <Header sidebar={sidebar} navigation={navigation}>
          {isTop && <CompactNav items={compactItems} />}
          {breadcrumb && <div className={isTop ? "min-w-0 lg:hidden" : "min-w-0"}>{breadcrumb}</div>}
        </Header>
        <AgentOfflineBanner />
        {isTop && breadcrumb && <div className="@container hidden px-8 pt-6 lg:block">{breadcrumb}</div>}
        {page}
        <TerminalDrawerSpacer />
      </div>
      <FloatingMods />
    </div>
  );
}

export default AppShell;
