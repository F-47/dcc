import { cn } from "cn";
import { useMatch } from "react-router";
import type { TNavigationStyle } from "@deveye/shared";
import StartTerminal from "@/features/ai/terminal/start-terminal";
import TerminalToggle from "@/features/ai/terminal/terminal-toggle";
import { useTerminalDrawer } from "@/hooks/use-terminal-drawer";
import { SidebarSheet } from "./sidebar";

type Props = {
  sidebar: React.ReactNode;
  navigation: TNavigationStyle;
  children?: React.ReactNode;
};

function Header({ sidebar, navigation, children }: Props) {
  const drawer = useTerminalDrawer();
  const projectId = useMatch({ path: "/projects/:projectId", end: false })?.params.projectId;

  return (
    <header
      data-ui="header"
      data-tauri-drag-region="deep"
      className="border-border bg-background/(--surface-opacity) @container sticky top-0 z-10 flex h-14 shrink-0 items-center justify-between gap-3 border-b px-4 backdrop-blur-xl sm:px-6"
    >
      <div className="flex min-w-0 items-center gap-2 overflow-hidden text-sm">
        <SidebarSheet isAlwaysShown={navigation === "menu"}>{sidebar}</SidebarSheet>
        {children}
      </div>
      <div className="mr-(--window-controls-width) flex shrink-0 items-center gap-2">
        <div className={cn("hidden", navigation !== "sidebar" && "lg:block")}>
          <StartTerminal projectId={projectId} onStarted={drawer.show} />
        </div>
        <TerminalToggle />
      </div>
    </header>
  );
}

export default Header;
