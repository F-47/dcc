import { useState } from "react";
import { AI_TOOL_NAMES, type TAiToolId } from "@dcc/shared";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useGetAiTools } from "@/services/ai";
import { useStartTerminal } from "@/services/ai-terminals";
import { describeApiError } from "@/services/axios";
import AiToolSelect from "../tools/ai-tool-select";

type Props = {
  projectId: string;
  onStarted: (sessionId: string) => void;
};

function StartTerminal({ projectId, onStarted }: Props) {
  const toolsQuery = useGetAiTools();
  const startMutation = useStartTerminal(projectId);
  const [tool, setTool] = useState<TAiToolId | null>(null);

  const installedTools = toolsQuery.data?.filter((candidate) => candidate.installed).map(({ id }) => id) ?? [];
  const chosenTool = tool ?? installedTools[0] ?? null;

  const start = (target: TAiToolId) =>
    startMutation.mutate(
      { tool: target, cols: 120, rows: 30 },
      {
        onSuccess: (session) => onStarted(session.id),
        onError: (error) =>
          toast.add({
            title: `Couldn't start ${AI_TOOL_NAMES[target]}`,
            description: describeApiError(error, "Something went wrong"),
            type: "error",
          }),
      },
    );

  if (toolsQuery.isSuccess && installedTools.length === 0) {
    return <p className="text-muted-foreground shrink-0 text-sm">Install an AI tool from the AI page first.</p>;
  }

  return (
    <div className="flex shrink-0 items-center gap-2">
      <div className="w-44">
        <AiToolSelect id="terminal-tool" tools={installedTools} value={chosenTool} onChange={setTool} />
      </div>
      <Button
        size="sm"
        disabled={!chosenTool || startMutation.isPending}
        onClick={() => chosenTool && start(chosenTool)}
      >
        Start
      </Button>
    </div>
  );
}

export default StartTerminal;
