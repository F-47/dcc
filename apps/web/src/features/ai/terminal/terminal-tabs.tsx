import { cn } from "cn";
import { X } from "lucide-react";
import { TERMINAL_TOOL_NAMES, type TTerminalSession } from "@deveye/shared";
import { terminalPlace } from "./terminal-place";
import TerminalStatus from "./terminal-status";
import TerminalToolIcon from "./terminal-tool-icon";

type Props = {
  sessions: TTerminalSession[];
  shownIds: string[];
  selectedId: string | undefined;
  onSelect: (sessionId: string) => void;
  onClose: (session: TTerminalSession) => void;
};

function TerminalTabs({ sessions, shownIds, selectedId, onSelect, onClose }: Props) {
  return (
    <div role="tablist" className="flex gap-1">
      {sessions.map((session) => {
        const isSelected = session.id === selectedId;

        return (
          <div
            key={session.id}
            className={cn(
              "flex shrink-0 items-center rounded-md border border-transparent text-sm",
              shownIds.includes(session.id) && "border-border",
              isSelected && "bg-muted",
              !session.isRunning && "text-muted-foreground",
            )}
          >
            <button
              type="button"
              role="tab"
              aria-selected={isSelected}
              className="flex items-center gap-2 py-1.5 pr-1 pl-3"
              onClick={() => onSelect(session.id)}
            >
              <TerminalToolIcon tool={session.tool} />
              {TERMINAL_TOOL_NAMES[session.tool]}
              <span className="text-muted-foreground text-xs">{terminalPlace(session)}</span>
              <TerminalStatus session={session} />
            </button>
            <button
              type="button"
              className="hover:bg-muted mr-1 rounded p-1"
              aria-label={session.isRunning ? "Stop and close" : "Close"}
              title={session.isRunning ? "Stop and close" : "Close"}
              onClick={() => onClose(session)}
            >
              <X className="size-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export default TerminalTabs;
