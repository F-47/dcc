import { cn } from "cn";
import { Loader2, Play, Square } from "lucide-react";
import type { TDevServer } from "@deveye/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { testOutcome, type TTestOutcome } from "@/services/test-runs";
import { formatRelativeTime } from "@/utils/date";
import { STATE_TONES } from "@/utils/tone";
import type { TTestScript } from "./test-scripts";

const OUTCOME_TONES: Record<TTestOutcome, string> = {
  running: STATE_TONES.warning,
  passed: STATE_TONES.success,
  failed: STATE_TONES.destructive,
  stopped: STATE_TONES.neutral,
};

type Props = {
  testScript: TTestScript;
  run?: TDevServer;
  isSelected: boolean;
  isPending: boolean;
  onRun: () => void;
  onStop: (runId: string) => void;
  onSelect: (runId: string) => void;
};

function TestScriptRow({ testScript, run, isSelected, isPending, onRun, onStop, onSelect }: Props) {
  const outcome = run && testOutcome(run);

  return (
    <li className={cn("flex flex-wrap items-center gap-4 p-4", isSelected && "bg-muted/40")}>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">
          <span className="text-muted-foreground">{testScript.workspaceName} / </span>
          {testScript.script}
        </p>
        <p className="text-muted-foreground truncate font-mono text-xs">{testScript.command}</p>
      </div>

      {run && outcome && (
        <div className="flex items-center gap-3">
          {run.stoppedAt && (
            <span className="text-muted-foreground text-xs tabular-nums">
              {formatRelativeTime(run.stoppedAt)} · took{" "}
              {((Date.parse(run.stoppedAt) - Date.parse(run.startedAt)) / 1000).toFixed(1)}s
            </span>
          )}
          <Badge variant="outline" className={OUTCOME_TONES[outcome]}>
            {outcome}
          </Badge>
          {!isSelected && (
            <Button size="sm" variant="ghost" onClick={() => onSelect(run.id)}>
              Show output
            </Button>
          )}
        </div>
      )}

      {run && outcome === "running" ? (
        <Button
          size="sm"
          variant="outline"
          disabled={isPending || run.status === "STOPPING"}
          onClick={() => onStop(run.id)}
        >
          <Square className="size-3.5" />
          Stop
        </Button>
      ) : (
        <Button size="sm" disabled={isPending} onClick={onRun}>
          {isPending ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
          {run ? "Run again" : "Run"}
        </Button>
      )}
    </li>
  );
}

export default TestScriptRow;
