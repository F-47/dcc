import { Bot, Loader2 } from "lucide-react";
import { AI_TOOL_NAMES, type TAiChoice } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useAiChoice } from "@/hooks/use-ai-choice";
import { useTerminalDrawer } from "@/hooks/use-terminal-drawer";
import { useFixTestsWithAi } from "@/services/ai/ai-terminals";
import { describeApiError } from "@/services/api/axios";

type Props = {
  projectId: string;
  runId: string;
};

function FixTestsButton({ projectId, runId }: Props) {
  const { choice } = useAiChoice("tests");
  const fixMutation = useFixTestsWithAi(projectId);
  const { show } = useTerminalDrawer();

  const start = (choice: TAiChoice) =>
    fixMutation.mutate(
      { runId, ...choice },
      {
        onSuccess: (session) => show(session.id),
        onError: (error) =>
          toast.add({
            title: `Couldn't start ${AI_TOOL_NAMES[choice.tool]}`,
            description: describeApiError(error, "Something went wrong"),
            type: "error",
          }),
      },
    );

  return (
    <Button
      size="sm"
      disabled={!choice || fixMutation.isPending}
      title={choice ? undefined : "No AI tool is installed"}
      onClick={() => choice && start(choice)}
    >
      {fixMutation.isPending ? <Loader2 className="size-4 animate-spin" /> : <Bot className="size-4" />}
      {fixMutation.isPending ? "Starting..." : `Fix with ${choice ? AI_TOOL_NAMES[choice.tool] : "AI"}`}
    </Button>
  );
}

export default FixTestsButton;
