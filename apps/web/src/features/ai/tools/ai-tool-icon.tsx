import { cn } from "cn";
import { AI_TOOL_NAMES, type TAiToolId } from "@deveye/shared";
import antigravityIcon from "@/assets/ai-tools/antigravity.svg";
import claudeCodeIcon from "@/assets/ai-tools/claude-code.svg";
import codexIcon from "@/assets/ai-tools/codex.svg";
import opencodeIcon from "@/assets/ai-tools/opencode.svg";

type Props = {
  tool: TAiToolId;
  className?: string;
};

const ICONS: Record<TAiToolId, { src: string; className?: string }> = {
  "claude-code": { src: claudeCodeIcon },
  opencode: { src: opencodeIcon, className: "dark:invert" },
  codex: { src: codexIcon },
  antigravity: { src: antigravityIcon },
};

function AiToolIcon({ tool, className }: Props) {
  const icon = ICONS[tool];

  return (
    <img
      src={icon.src}
      alt={AI_TOOL_NAMES[tool]}
      title={AI_TOOL_NAMES[tool]}
      className={cn("size-4 shrink-0", icon.className, className)}
    />
  );
}

export default AiToolIcon;
