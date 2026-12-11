import { cn } from "cn";
import { AI_TOOL_NAMES } from "@dcc/shared";
import { useTerminalDrawer } from "@/hooks/use-terminal-drawer";
import { useGetTerminals } from "@/services/ai-terminals";
import AiToolIcon from "../tools/ai-tool-icon";
import TerminalStatus from "./terminal-status";

function SidebarTerminals() {
  const drawer = useTerminalDrawer();
  const sessions = useGetTerminals().data ?? [];

  if (sessions.length === 0) return null;

  return (
    <div className="space-y-1">
      <p className="text-muted-foreground px-3 pb-2 text-xs font-medium tracking-widest uppercase">Terminals</p>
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
            <AiToolIcon tool={session.tool} />
            <span className="min-w-0 flex-1 truncate">
              {AI_TOOL_NAMES[session.tool]}
              <span className="text-muted-foreground block truncate text-xs">
                {session.isRunning ? session.projectName : `${session.projectName}, exited`}
              </span>
            </span>
            <TerminalStatus session={session} />
          </button>
        );
      })}
    </div>
  );
}

export default SidebarTerminals;
