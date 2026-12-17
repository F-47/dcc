import { FlaskConical } from "lucide-react";
import { useState } from "react";
import { useParams } from "react-router";
import PageIntro from "@/components/page-intro";
import EmptyState from "@/components/states/empty-state";
import QueryFallback from "@/components/states/query-fallback";
import SectionError from "@/components/states/section-error";
import { toast } from "@/components/ui/toast";
import TestRunOutput from "@/features/tests/test-run-output";
import TestScriptRow from "@/features/tests/test-script-row";
import { findTestScripts, type TTestScript } from "@/features/tests/test-scripts";
import { describeApiError } from "@/services/api/axios";
import { useGetProjectScripts } from "@/services/projects/projects";
import { useGetTestRuns, useStartTestRun, useStopTestRun } from "@/services/test-runs";

function TestsPage() {
  const { projectId = "" } = useParams();
  const [selectedRunId, setSelectedRunId] = useState<string | null>(null);

  const scriptsQuery = useGetProjectScripts(projectId);
  const runsQuery = useGetTestRuns(projectId);
  const startMutation = useStartTestRun(projectId);
  const stopMutation = useStopTestRun(projectId);

  if (!scriptsQuery.data) {
    return (
      <QueryFallback
        query={scriptsQuery}
        loadingLabel="Loading test scripts..."
        errorTitle="Couldn't load test scripts"
        backTo={{ to: `/projects/${projectId}`, label: "Back to project" }}
      />
    );
  }

  const testScripts = findTestScripts(scriptsQuery.data.workspaces);
  const runs = [...(runsQuery.data ?? [])].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  const selectedRun = runs.find((run) => run.id === selectedRunId) ?? runs[0];

  const handleRun = ({ workspacePath, script }: TTestScript) =>
    startMutation.mutate(
      { workspacePath, script },
      {
        onSuccess: (run) => setSelectedRunId(run.id),
        onError: (error) =>
          toast.add({
            title: "Couldn't run the tests",
            description: describeApiError(error, "Something went wrong"),
            type: "error",
          }),
      },
    );

  const handleStop = (runId: string) =>
    stopMutation.mutate(runId, {
      onError: (error) =>
        toast.add({
          title: "Couldn't stop the tests",
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  return (
    <div className="space-y-4">
      <PageIntro
        icon={FlaskConical}
        category="Development"
        title="Tests"
        description="Run this project's test scripts and watch the output live."
      />

      {runsQuery.isError && (
        <SectionError
          error={runsQuery.error}
          fallback="Couldn't load the test runs."
          onRetry={() => void runsQuery.refetch()}
        />
      )}

      {testScripts.length === 0 ? (
        <EmptyState
          icon={FlaskConical}
          title="No test scripts found"
          description='Add a "test" script to a package.json in this project to run it from here. Watch and debug scripts are left out because they never finish.'
        />
      ) : (
        <ul className="border-border bg-card divide-border divide-y overflow-hidden rounded-xl border">
          {testScripts.map((testScript) => {
            const { workspacePath, script } = testScript;
            const run = runs.find((item) => item.workspacePath === workspacePath && item.script === script);
            const isStarting =
              startMutation.isPending &&
              startMutation.variables.workspacePath === workspacePath &&
              startMutation.variables.script === script;

            return (
              <TestScriptRow
                key={`${workspacePath}:${script}`}
                testScript={testScript}
                run={run}
                isSelected={run !== undefined && run.id === selectedRun?.id}
                isPending={isStarting || (stopMutation.isPending && stopMutation.variables === run?.id)}
                onRun={() => handleRun(testScript)}
                onStop={handleStop}
                onSelect={setSelectedRunId}
              />
            );
          })}
        </ul>
      )}

      {selectedRun && <TestRunOutput key={selectedRun.id} projectId={projectId} run={selectedRun} />}
    </div>
  );
}

export default TestsPage;
