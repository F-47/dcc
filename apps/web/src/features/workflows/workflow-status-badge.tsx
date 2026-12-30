import type { TWorkflowRunStatus, TWorkflowStepRunStatus } from "@deveye/shared";
import { Badge } from "@/components/ui/badge";

type TStatus = TWorkflowStepRunStatus | TWorkflowRunStatus;

const NEUTRAL = "border-border bg-muted text-muted-foreground";
const BUSY = "border-amber-500/20 bg-amber-500/10 text-amber-600";
const GOOD = "border-emerald-500/20 bg-emerald-500/10 text-emerald-600";
const BAD = "border-destructive/20 bg-destructive/10 text-destructive";

const STATUS: Record<TStatus, { label: string; className: string }> = {
  PENDING: { label: "waiting", className: NEUTRAL },
  STARTING: { label: "starting", className: BUSY },
  RUNNING: { label: "running", className: BUSY },
  READY: { label: "ready", className: GOOD },
  REUSED: { label: "already running", className: GOOD },
  OPENED: { label: "opened", className: GOOD },
  DONE: { label: "done", className: GOOD },
  FAILED: { label: "failed", className: BAD },
  SKIPPED: { label: "skipped", className: NEUTRAL },
  STOPPED: { label: "stopped", className: NEUTRAL },
};

type Props = {
  status: TStatus;
};

function WorkflowStatusBadge({ status }: Props) {
  return (
    <Badge variant="outline" className={STATUS[status].className}>
      {STATUS[status].label}
    </Badge>
  );
}

export default WorkflowStatusBadge;
