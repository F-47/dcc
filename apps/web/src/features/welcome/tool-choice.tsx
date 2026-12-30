import { CircleCheck, Loader2 } from "lucide-react";
import { AI_TOOL_IDS, AI_TOOL_NAMES, type TAiChoice } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import AiChoicePicker from "@/features/ai/tools/ai-choice-picker";
import AiToolIcon from "@/features/ai/tools/ai-tool-icon";
import { useStartToolInstall } from "@/features/ai/tools/use-start-tool-install";
import { useAiChoice } from "@/hooks/use-ai-choice";
import { useGetAiTools } from "@/services/ai/ai";

type Props = {
  value: TAiChoice | null;
  onChange: (choice: TAiChoice) => void;
};

function ToolChoice({ value, onChange }: Props) {
  const toolsQuery = useGetAiTools();
  const { installedTools } = useAiChoice("general");
  const { install, installingId } = useStartToolInstall();

  if (toolsQuery.isPending) return <Skeleton className="h-24" />;
  if (toolsQuery.isError) {
    return (
      <p className="text-muted-foreground text-sm">Couldn't check your AI tools. You can choose one in Settings.</p>
    );
  }

  if (value) {
    return (
      <>
        <p className="flex items-center gap-2 text-sm font-medium">
          <CircleCheck className="text-success size-4" />
          {installedTools.length === 1 ? "Found on this computer" : `Found ${installedTools.length} on this computer`}
        </p>
        <AiChoicePicker
          id="tour-default-tool"
          className="w-full"
          tools={installedTools}
          value={value}
          onChange={onChange}
        />
      </>
    );
  }

  return (
    <>
      <p className="text-sm font-medium">No AI tool found. Install one, or do it later:</p>
      <ul className="grid gap-2 sm:grid-cols-2">
        {AI_TOOL_IDS.map((id) => (
          <li key={id} className="bg-card flex items-center gap-2 rounded-lg border p-2 text-sm">
            <AiToolIcon tool={id} />
            <span className="min-w-0 flex-1 truncate">{AI_TOOL_NAMES[id]}</span>
            <Button
              size="xs"
              variant="outline"
              aria-label={`Install ${AI_TOOL_NAMES[id]}`}
              disabled={installingId !== null}
              onClick={() => install(id)}
            >
              {installingId === id && <Loader2 className="animate-spin" />}
              Install
            </Button>
          </li>
        ))}
      </ul>
    </>
  );
}

export default ToolChoice;
