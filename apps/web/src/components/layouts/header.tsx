import Logout from "@/components/logout";
import ThemeToggler from "@/components/theme-toggler";
import AgentStatus from "../agent-status";

type Props = {
  children?: React.ReactNode;
};

function Header({ children }: Props) {
  return (
    <header className="border-border bg-background sticky top-0 z-10 flex h-14 shrink-0 items-center justify-between border-b px-6">
      <div className="flex min-w-0 items-center gap-2 overflow-hidden text-sm">{children}</div>
      <div className="flex shrink-0 items-center gap-2">
        <AgentStatus />
        <ThemeToggler />
        <Logout />
      </div>
    </header>
  );
}

export default Header;
