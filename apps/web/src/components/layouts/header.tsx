import Logout from "@/components/logout";
import TerminalToggle from "@/features/ai/terminal/terminal-toggle";
import AgentStatus from "./agent-status";
import { SidebarSheet } from "./sidebar";
import ThemeToggler from "./theme-toggler";

type Props = {
  sidebar: React.ReactNode;
  children?: React.ReactNode;
  actions?: React.ReactNode;
};

function Header({ sidebar, children, actions }: Props) {
  const accountActions = (
    <>
      <ThemeToggler />
      <Logout />
    </>
  );

  return (
    <header className="border-border bg-background @container sticky top-0 z-10 flex h-14 shrink-0 items-center justify-between gap-3 border-b px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-2 overflow-hidden text-sm">
        <SidebarSheet status={<AgentStatus />} footer={accountActions}>
          {sidebar}
        </SidebarSheet>
        {children}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {actions}
        <TerminalToggle />
        <div className="hidden items-center gap-2 lg:flex">
          <AgentStatus />
          {accountActions}
        </div>
      </div>
    </header>
  );
}

export default Header;
