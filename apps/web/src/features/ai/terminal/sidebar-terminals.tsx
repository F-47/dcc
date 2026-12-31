import { cn } from "cn";
import { useMatch } from "react-router";
import { TERMINAL_TOOL_NAMES } from "@deveye/shared";
import { useTerminalDrawer } from "@/hooks/use-terminal-drawer";
import { useGetTerminals } from "@/services/ai/ai-terminals";
import StartTerminal from "./start-terminal";
import { terminalPlace } from "./terminal-place";
import TerminalStatus from "./terminal-status";
import TerminalToolIcon from "./terminal-tool-icon";

function SidebarTerminals() {
  const drawer = useTerminalDrawer();
  const projectId = useMatch({ path: "/projects/:projectId", end: false })?.params.projectId;
  const sessions = useGetTerminals().data ?? [];

  return (
    <div data-ui="terminals" className="border-border shrink-0 border-t p-3">
      <div className="flex items-center justify-between pr-1 pb-1 pl-3">
        <p className="text-muted-foreground text-xs font-medium tracking-widest uppercase">Terminals</p>
        <StartTerminal projectId={projectId} onStarted={drawer.show} />
      </div>
      <div className="max-h-[30dvh] space-y-1 overflow-y-auto">
        {sessions.map((session) => {
          const isActive = drawer.isOpen && drawer.selectedId === session.id;

          return (
            <button
              key={session.id}
              type="button"
              onClick={() => drawer.show(session.id)}
              className={cn(
                "flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm transition-colors",
                isActive
                  ? "bg-sidebar-accent text-sidebar-accent-foreground font-medium"
                  : "text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground",
              )}
            >
              <TerminalToolIcon tool={session.tool} />
              <span className="min-w-0 flex-1 truncate">
                {TERMINAL_TOOL_NAMES[session.tool]}
                <span className="text-muted-foreground block truncate text-xs">{terminalPlace(session)}</span>
              </span>
              <TerminalStatus session={session} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default SidebarTerminals;
