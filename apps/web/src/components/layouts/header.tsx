import TerminalToggle from "@/features/ai/terminal/terminal-toggle";
import { SidebarSheet } from "./sidebar";

type Props = {
  sidebar: React.ReactNode;
  children?: React.ReactNode;
};

function Header({ sidebar, children }: Props) {
  return (
    <header
      data-tauri-drag-region="deep"
      className="border-border bg-background @container sticky top-0 z-10 flex h-14 shrink-0 items-center justify-between gap-3 border-b px-4 sm:px-6"
    >
      <div className="flex min-w-0 items-center gap-2 overflow-hidden text-sm">
        <SidebarSheet>{sidebar}</SidebarSheet>
        {children}
      </div>
      <div className="mr-(--window-controls-width) flex shrink-0 items-center gap-2">
        <TerminalToggle />
      </div>
    </header>
  );
}

export default Header;
