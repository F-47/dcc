import { cn } from "cn";
import type { TTerminalSession } from "@dcc/shared";

type Props = {
  session: TTerminalSession;
};

const STATUSES = {
  working: { label: "Working", className: "animate-pulse bg-amber-500" },
  waiting: { label: "Waiting for you", className: "bg-emerald-500" },
  exited: { label: "Exited", className: "bg-muted-foreground/40" },
};

function TerminalStatus({ session }: Props) {
  const status = STATUSES[!session.isRunning ? "exited" : session.isBusy ? "working" : "waiting"];

  return (
    <span
      role="img"
      aria-label={status.label}
      title={status.label}
      className={cn("size-2 shrink-0 rounded-full", status.className)}
    />
  );
}

export default TerminalStatus;
