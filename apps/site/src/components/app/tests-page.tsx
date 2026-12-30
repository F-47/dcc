import {
  Bot,
  ChevronDown,
  FlaskConical,
  Loader2,
  Maximize2,
  MousePointer2,
  Play,
  Plus,
  SquareTerminal,
  X,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { Arrive } from "@/components/scene";
import { Badge, PageIntro, SmallButton, Swap, ToolIcon } from "./pieces";

const OUTPUT = [
  " RUN  v5.1.2 bookings-api",
  "",
  " ✓ src/rooms.test.ts (4 tests) 38ms",
  " ✓ src/cancel.test.ts (3 tests) 21ms",
  " ❯ src/bookings.test.ts (5 tests | 1 failed) 64ms",
  "   × refuses two stays that overlap",
  "     → expected 201 to equal 409",
  "",
  " Test Files  1 failed | 2 passed (3)",
  "      Tests  1 failed | 11 passed (12)",
];

const FAILED_AT = 1.9;
const CLICKED_AT = 3.2;

function Terminal() {
  return (
    <motion.div
      variants={{
        hidden: { y: "100%" },
        shown: { y: 0, transition: { delay: CLICKED_AT + 0.3, duration: 0.45, ease: "easeOut" } },
      }}
      className="border-line bg-panel absolute inset-x-0 bottom-0 flex h-[52%] flex-col rounded-t-xl border-t shadow-2xl"
    >
      <p className="text-dim flex h-9 shrink-0 items-center gap-1.5 px-3 text-xs">
        <SquareTerminal className="size-3.5" /> Terminal <span>· 1 running</span>
        <Maximize2 className="text-ink ml-auto size-3" />
        <ChevronDown className="text-ink mx-2 size-3" />
      </p>
      <p className="border-line flex shrink-0 items-center gap-2 border-y px-4 py-2">
        <span className="bg-raised flex items-center gap-2 rounded-lg px-2.5 py-1 text-xs font-medium">
          <ToolIcon tool="claude-code" /> Claude Code <span className="text-dim">bookings-api</span>
          <X className="text-dim size-3" />
        </span>
        <Plus className="size-3" />
      </p>
      <div className="flex min-h-0 flex-1 p-2">
        <div className="flex-1 rounded-lg bg-[#070c19] p-3 font-mono text-xs leading-5">
          <Arrive at={CLICKED_AT + 1}>&gt; Fix the failing tests in bookings-api</Arrive>
          <Arrive at={CLICKED_AT + 1.6} className="text-dim mt-2">
            Reading src/bookings.test.ts
          </Arrive>
          <Arrive at={CLICKED_AT + 2.2} className="text-dim">
            Reading src/bookings.service.ts
          </Arrive>
        </div>
      </div>
    </motion.div>
  );
}

function TestsPage() {
  return (
    <div className="flex h-full flex-col gap-4 font-[Inter_Variable] text-sm">
      <PageIntro
        icon={FlaskConical}
        category="Development"
        title="Tests"
        description="Run this project's test scripts and watch the output live."
      />
      <div className="border-line bg-panel flex flex-wrap items-center gap-4 rounded-xl border p-4">
        <div className="min-w-0 flex-1">
          <p className="truncate font-medium">
            <span className="text-dim">bookings-api / </span>test
          </p>
          <p className="text-dim truncate font-mono text-xs">vitest run</p>
        </div>
        <Swap
          at={FAILED_AT}
          className="items-center justify-items-end"
          before={<Badge tone="busy">running</Badge>}
          after={
            <span className="flex items-center gap-3">
              <span className="text-dim text-xs max-sm:hidden">now · took 2.4s</span>
              <Badge tone="failed">failed</Badge>
            </span>
          }
        />
        <SmallButton variant="ghost" className="max-sm:hidden">
          Output
        </SmallButton>
        <SmallButton variant="primary">
          <Play /> Run again
        </SmallButton>
      </div>
      <div>
        <p className="text-lg font-semibold">Output</p>
        <p className="text-dim font-mono text-xs">npm run test</p>
      </div>
      <div className="border-line bg-panel flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border">
        <div className="min-h-0 flex-1 overflow-hidden p-4 font-mono text-xs leading-5">
          {OUTPUT.map((line, index) => (
            <Arrive key={index} at={0.2 + index * 0.16} className="flex gap-3 whitespace-pre">
              <span className="text-dim max-sm:hidden">1:15:0{Math.floor(index / 4)} PM</span>
              <span className="text-dim w-12 max-sm:hidden">stdout</span>
              {line || " "}
            </Arrive>
          ))}
        </div>
        <div className="border-line flex min-h-14 items-center justify-between gap-3 border-t px-4 py-3">
          <Swap
            at={FAILED_AT}
            className="items-center font-medium"
            before={
              <span className="text-dim flex items-center gap-2">
                <Loader2 className="size-4 animate-spin" /> Running...
              </span>
            }
            after={
              <>
                <span className="text-bad flex items-center gap-2">
                  <XCircle className="size-4 shrink-0" /> Tests failed (exit code 1)
                </span>
                <span className="text-dim ml-6 block text-xs font-normal">1 failed | 11 passed (12)</span>
              </>
            }
          />
          <Arrive at={FAILED_AT + 0.1} className="relative">
            <SmallButton variant="primary">
              <Bot /> Fix with Claude Code
            </SmallButton>
            <motion.span
              className="absolute right-2 -bottom-3"
              variants={{
                hidden: { x: -220, y: -120, opacity: 0 },
                shown: { x: 0, y: 0, opacity: 1, transition: { delay: CLICKED_AT - 0.9, duration: 0.8 } },
              }}
            >
              <MousePointer2 className="fill-ink stroke-page size-6" />
            </motion.span>
          </Arrive>
        </div>
      </div>
      <Terminal />
    </div>
  );
}

export default TestsPage;
