import { cn } from "cn";
import { ChevronDown, SquareTerminal } from "lucide-react";
import { Arrive } from "@/components/scene";
import { SmallButton, ToolIcon } from "./pieces";

export const TERMINALS = [
  { tool: "claude-code", name: "Claude Code", project: "storefront" },
  { tool: "codex", name: "Codex", project: "bookings-api" },
  { tool: "opencode", name: "OpenCode", project: "recipe-box" },
] as const;

export type TTerminalTool = (typeof TERMINALS)[number]["tool"];

export type TAnswer = "yes" | "no";

const SCRIPTS: Record<TTerminalTool, string[]> = {
  "claude-code": ["> Update the total when the cart changes", "Reading src/cart.ts", "May I edit src/cart.ts?"],
  codex: ["> Send a reminder before each booking", "Reading src/bookings.service.ts", "Working..."],
  opencode: ["> Make the recipe search faster", "Edited src/search.ts", "✓ 8 tests passed", "Done."],
};

const REPLIES: Record<TAnswer, string[]> = {
  yes: ["> Yes", "Edited src/cart.ts", "✓ 12 tests passed", "Done. The total now follows the cart."],
  no: ["> No", "Okay, I left src/cart.ts as it is."],
};

function Lines({ lines }: { lines: string[] }) {
  return lines.map((line, index) => (
    <Arrive key={line} at={0.1 + index * 0.4} className={line.startsWith(">") ? undefined : "text-dim"}>
      {line}
    </Arrive>
  ));
}

type Props = {
  tool: TTerminalTool;
  answer: TAnswer | null;
  onAnswer: (answer: TAnswer) => void;
  onOpen: (tool: TTerminalTool) => void;
  onClose: () => void;
};

function TerminalPanel({ tool, answer, onAnswer, onOpen, onClose }: Props) {
  return (
    <div className="border-line bg-panel flex h-[55%] shrink-0 flex-col rounded-t-xl border-t">
      <button
        onClick={onClose}
        aria-expanded
        className="text-dim hover:text-ink flex h-10 shrink-0 cursor-pointer items-center gap-1.5 px-3"
      >
        <SquareTerminal className="size-4" /> Terminal <span className="text-xs">· 3 running</span>
        <ChevronDown className="text-ink mr-2 ml-auto size-3" />
      </button>
      <div className="border-line flex shrink-0 gap-2 overflow-x-auto border-y px-4 py-2">
        {TERMINALS.map((terminal) => (
          <button
            key={terminal.tool}
            aria-pressed={terminal.tool === tool}
            onClick={() => onOpen(terminal.tool)}
            className={cn(
              "hover:bg-raised flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1 text-xs font-medium whitespace-nowrap",
              terminal.tool === tool && "bg-raised",
            )}
          >
            <ToolIcon tool={terminal.tool} /> {terminal.name}
            <span className="text-dim max-sm:hidden">{terminal.project}</span>
          </button>
        ))}
      </div>
      <div className="min-h-0 flex-1 p-2">
        <div
          key={tool}
          role="log"
          className="h-full space-y-1 overflow-y-auto rounded-lg bg-[#070c19] p-3 font-mono text-xs leading-5"
        >
          <Lines lines={SCRIPTS[tool]} />
          {tool === "claude-code" && answer && <Lines lines={REPLIES[answer]} />}
          {tool === "claude-code" && !answer && (
            <Arrive at={1.3} className="flex gap-2 pt-1 font-[Inter_Variable]">
              <SmallButton variant="primary" onClick={() => onAnswer("yes")}>
                1. Yes
              </SmallButton>
              <SmallButton onClick={() => onAnswer("no")}>2. No</SmallButton>
            </Arrive>
          )}
        </div>
      </div>
    </div>
  );
}

export default TerminalPanel;
