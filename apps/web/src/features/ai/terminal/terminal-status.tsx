import { cn } from "cn";
import type { TTerminalAlertKind, TTerminalSession } from "@deveye/shared";
import { useTerminalDrawer } from "@/hooks/use-terminal-drawer";

type Props = {
  session: TTerminalSession;
};

const STATUSES = {
  failed: { label: "Failed", className: "bg-destructive ring-3 ring-destructive/30" },
  needsYou: { label: "Needs you", className: "bg-destructive ring-destructive/30 ring-3" },
  finished: { label: "Finished", className: "bg-sky-500 ring-3 ring-sky-500/30" },
  working: { label: "Working", className: "animate-pulse bg-amber-500" },
  ready: { label: "Waiting for you", className: "bg-emerald-500" },
  exited: { label: "Exited", className: "bg-muted-foreground/40" },
};

function statusOf(session: TTerminalSession, alert: TTerminalAlertKind | undefined): keyof typeof STATUSES {
  if (!session.isRunning) return "exited";
  if (alert === "failed") return "failed";
  if (alert === "waiting") return "needsYou";
  if (alert === "done") return "finished";
  return session.isBusy ? "working" : "ready";
}

function TerminalStatus({ session }: Props) {
  const { alerts } = useTerminalDrawer();
  const status = STATUSES[statusOf(session, alerts.get(session.id))];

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
