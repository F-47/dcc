import { CheckCircle2, CircleSlash, Loader2, XCircle } from "lucide-react";
import { devServerCommandLine, type TDevServer } from "@deveye/shared";
import LogViewer from "@/features/dev-servers/log-viewer";
import { useDevServerLogs } from "@/services/dev-servers/dev-server-logs";
import { testOutcome } from "@/services/test-runs";
import FixTestsButton from "./fix-tests-button";

// Vitest and Jest end with a line like "Tests  11 failed | 300 passed (311)".
const SUMMARY_LINE = /^\s*Tests:?\s+(\d.*)$/;

type Props = {
  projectId: string;
  run: TDevServer;
};

function TestRunOutput({ projectId, run }: Props) {
  const { logs, connection, error } = useDevServerLogs(run.id);
  const outcome = testOutcome(run);
  const summary = outcome !== "running" && logs.findLast(({ text }) => SUMMARY_LINE.test(text))?.text;

  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold">Output</h2>
        <p className="text-muted-foreground font-mono text-xs">
          {devServerCommandLine(run)}
          {run.workspacePath !== "." && ` · ${run.workspacePath}`}
        </p>
      </div>

      {error && <p className="text-destructive text-sm">{error}</p>}

      <LogViewer
        logs={logs}
        label="Test output"
        emptyMessage={connection === "live" ? "No output yet." : "Connecting..."}
        footer={
          <div className="border-border flex min-h-14 flex-wrap items-center justify-between gap-3 border-t px-4 py-3">
            <div role="status" className="text-sm font-medium">
              {outcome === "running" && (
                <p className="text-muted-foreground flex items-center gap-2">
                  <Loader2 className="size-4 animate-spin" />
                  Running...
                </p>
              )}
              {outcome === "passed" && (
                <p className="text-success flex items-center gap-2">
                  <CheckCircle2 className="size-4" />
                  Tests passed
                </p>
              )}
              {outcome === "failed" && (
                <p className="text-destructive flex items-center gap-2">
                  <XCircle className="size-4 shrink-0" />
                  {run.exitCode === null
                    ? (run.error ?? "The tests couldn't run")
                    : `Tests failed (exit code ${run.exitCode})`}
                </p>
              )}
              {outcome === "stopped" && (
                <p className="text-muted-foreground flex items-center gap-2">
                  <CircleSlash className="size-4" />
                  Stopped before the tests finished
                </p>
              )}
              {summary && (
                <p className="text-muted-foreground ml-6 text-xs font-normal">{summary.match(SUMMARY_LINE)?.[1]}</p>
              )}
            </div>

            {outcome === "failed" && <FixTestsButton projectId={projectId} runId={run.id} />}
          </div>
        }
      />
    </section>
  );
}

export default TestRunOutput;
