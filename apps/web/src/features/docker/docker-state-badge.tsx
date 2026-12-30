import type { TDockerService } from "@deveye/shared";
import { Badge } from "@/components/ui/badge";

const RUNNING = "border-emerald-500/20 bg-emerald-500/10 text-emerald-600";
const BUSY = "border-amber-500/20 bg-amber-500/10 text-amber-600";
const FAILED = "border-destructive/20 bg-destructive/10 text-destructive";
const IDLE = "border-border bg-muted text-muted-foreground";

const STATE_STYLES: Record<TDockerService["state"], string> = {
  running: RUNNING,
  restarting: BUSY,
  removing: BUSY,
  paused: BUSY,
  dead: FAILED,
  exited: IDLE,
  created: IDLE,
  "not-created": IDLE,
};

type Props = {
  service: TDockerService;
};

function DockerStateBadge({ service }: Props) {
  const isUnhealthy = service.health === "unhealthy";
  const label = service.health && service.state === "running" ? service.health : service.state.replace("-", " ");

  return (
    <Badge variant="outline" className={isUnhealthy ? FAILED : STATE_STYLES[service.state]}>
      {label}
    </Badge>
  );
}

export default DockerStateBadge;
