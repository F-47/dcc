import { SquareTerminal } from "lucide-react";
import { useState } from "react";
import { useParams } from "react-router";
import { AI_TOOL_NAMES, type TAiToolId, type TTerminalSession } from "@dcc/shared";
import EmptyState from "@/components/states/empty-state";
import SectionError from "@/components/states/section-error";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import TerminalTabs from "@/features/ai/terminal/terminal-tabs";
import TerminalView from "@/features/ai/terminal/terminal-view";
import AiToolSelect from "@/features/ai/tools/ai-tool-select";
import { useGetAiTools } from "@/services/ai";
import { useCloseTerminal, useGetTerminals, useRefreshTerminals, useStartTerminal } from "@/services/ai-terminals";
import { describeApiError } from "@/services/axios";

function ProjectTerminalPage() {
  const { projectId = "" } = useParams();
  const toolsQuery = useGetAiTools();
  const terminalsQuery = useGetTerminals(projectId);
  const startMutation = useStartTerminal(projectId);
  const closeMutation = useCloseTerminal(projectId);
  const refreshTerminals = useRefreshTerminals(projectId);
  const [tool, setTool] = useState<TAiToolId | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const installedTools = toolsQuery.data?.filter((candidate) => candidate.installed).map(({ id }) => id) ?? [];
  const chosenTool = tool ?? installedTools[0] ?? null;
  const sessions = terminalsQuery.data ?? [];
  const selected = sessions.find((session) => session.id === selectedId) ?? sessions.at(-1);

  const start = (target: TAiToolId) =>
    startMutation.mutate(
      { tool: target, cols: 120, rows: 30 },
      {
        onSuccess: (session) => setSelectedId(session.id),
        onError: (error) =>
          toast.add({
            title: `Couldn't start ${AI_TOOL_NAMES[target]}`,
            description: describeApiError(error, "Something went wrong"),
            type: "error",
          }),
      },
    );

  const close = (session: TTerminalSession) =>
    closeMutation.mutate(session.id, {
      onError: (error) =>
        toast.add({
          title: "Couldn't close the terminal",
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  return (
    <main className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-semibold">Terminal</h2>
          <p className="text-muted-foreground text-sm">
            Run an AI tool in this project's folder. It keeps running when you leave this page.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-48">
            <AiToolSelect id="terminal-tool" tools={installedTools} value={chosenTool} onChange={setTool} />
          </div>
          <Button disabled={!chosenTool || startMutation.isPending} onClick={() => chosenTool && start(chosenTool)}>
            Start
          </Button>
        </div>
      </div>

      {terminalsQuery.isPending ? (
        <Skeleton className="h-[420px] rounded-xl" />
      ) : terminalsQuery.isError ? (
        <SectionError
          error={terminalsQuery.error}
          fallback="Couldn't load this project's terminals"
          onRetry={() => terminalsQuery.refetch()}
        />
      ) : !selected ? (
        <EmptyState
          icon={SquareTerminal}
          title="No terminals"
          description={
            installedTools.length > 0
              ? "Pick an AI tool and start it here, signed in with your own account."
              : "Install an AI tool from the AI page first."
          }
        />
      ) : (
        <>
          <TerminalTabs sessions={sessions} selectedId={selected.id} onSelect={setSelectedId} onClose={close} />
          <TerminalView key={selected.id} sessionId={selected.id} onExit={() => void refreshTerminals()} />
        </>
      )}
    </main>
  );
}

export default ProjectTerminalPage;
