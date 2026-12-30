import { Info } from "lucide-react";
import { Link } from "react-router";
import { AI_TOOL_NAMES, type TAiToolId } from "@deveye/shared";
import { useAiChoice } from "@/hooks/use-ai-choice";

type Props = {
  tool: TAiToolId;
};

function ToolNotInstalledNote({ tool }: Props) {
  const { installedTools, isLoaded } = useAiChoice("general");

  if (!isLoaded || installedTools.includes(tool)) return null;

  return (
    <p className="bg-muted/50 flex items-start gap-2 rounded-lg border p-3 text-sm">
      <Info className="text-primary mt-0.5 size-4 shrink-0" />
      <span>
        You can create this now, but you need {AI_TOOL_NAMES[tool]} to run it.{" "}
        <Link to="/ai" className="text-primary underline-offset-4 hover:underline">
          Install it on the AI page
        </Link>
      </span>
    </p>
  );
}

export default ToolNotInstalledNote;
