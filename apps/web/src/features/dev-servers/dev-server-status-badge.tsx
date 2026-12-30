import type { TDevServer } from "@deveye/shared";
import { Badge } from "@/components/ui/badge";

const STATUS_STYLES: Record<TDevServer["status"], string> = {
  RUNNING: "border-emerald-500/20 bg-emerald-500/10 text-emerald-600",
  STARTING: "border-amber-500/20 bg-amber-500/10 text-amber-600",
  STOPPING: "border-amber-500/20 bg-amber-500/10 text-amber-600",
  CRASHED: "border-destructive/20 bg-destructive/10 text-destructive",
  STOPPED: "border-border bg-muted text-muted-foreground",
};

type Props = {
  status: TDevServer["status"];
};

function DevServerStatusBadge({ status }: Props) {
  return (
    <Badge variant="outline" className={STATUS_STYLES[status]}>
      {status.toLowerCase()}
    </Badge>
  );
}

export default DevServerStatusBadge;
