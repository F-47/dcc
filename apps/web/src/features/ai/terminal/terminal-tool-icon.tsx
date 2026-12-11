import { SquareTerminal } from "lucide-react";
import { isShell, TERMINAL_TOOL_NAMES, type TTerminalTool } from "@dcc/shared";
import AiToolIcon from "../tools/ai-tool-icon";

type Props = {
  tool: TTerminalTool;
};

function TerminalToolIcon({ tool }: Props) {
  if (!isShell(tool)) return <AiToolIcon tool={tool} />;

  return <SquareTerminal aria-label={TERMINAL_TOOL_NAMES[tool]} className="size-4 shrink-0" />;
}

export default TerminalToolIcon;
