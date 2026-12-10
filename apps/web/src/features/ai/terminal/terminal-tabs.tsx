import { cn } from "cn";
import { X } from "lucide-react";
import { AI_TOOL_NAMES, type TTerminalSession } from "@dcc/shared";
import AiToolIcon from "../tools/ai-tool-icon";

type Props = {
  sessions: TTerminalSession[];
  selectedId: string | undefined;
  onSelect: (sessionId: string) => void;
  onClose: (session: TTerminalSession) => void;
};

function startTime(session: TTerminalSession) {
  return new Date(session.startedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function TerminalTabs({ sessions, selectedId, onSelect, onClose }: Props) {
  return (
    <div role="tablist" className="flex flex-wrap gap-1 border-b">
      {sessions.map((session) => {
        const isSelected = session.id === selectedId;

        return (
          <div
            key={session.id}
            className={cn(
              "-mb-px flex items-center rounded-t-md border border-transparent text-sm",
              isSelected && "border-border bg-background border-b-background",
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
              <AiToolIcon tool={session.tool} />
              {AI_TOOL_NAMES[session.tool]}
              <span className="text-muted-foreground text-xs">{session.isRunning ? startTime(session) : "exited"}</span>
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
