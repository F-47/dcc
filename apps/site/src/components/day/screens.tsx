import { Bell, Bot, CircleX, MousePointer2, Play } from "lucide-react";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import { NumberTicker } from "@/components/magicui/number-ticker";
import { Arrive, ChangingStatus, Status } from "@/components/scene";

function Title({ children }: { children: ReactNode }) {
  return <p className="mb-5 text-xl font-medium tracking-tight">{children}</p>;
}

function Toast({ at, title, text }: { at: number; title: string; text: string }) {
  return (
    <Arrive
      at={at}
      className="border-line bg-raised absolute right-5 bottom-5 flex items-center gap-3 rounded-lg border px-4 py-3 shadow-2xl"
    >
      <Bell className="text-bad size-4" />
      <p className="leading-snug">
        {title}
        <span className="text-dim block text-xs">{text}</span>
      </p>
    </Arrive>
  );
}

const TOOLS = [
  { name: "Claude Code", tokens: 1.5, unit: "M", sessions: 38, days: [4, 5, 3, 9, 6, 5, 4, 8, 5, 4, 7, 5, 9, 6] },
  { name: "Codex", tokens: 2.7, unit: "M", sessions: 17, days: [2, 7, 3, 2, 5, 9, 8, 4, 9, 3, 6, 8, 5, 7] },
  { name: "OpenCode", tokens: 275.8, unit: "K", sessions: 11, days: [0, 6, 0, 3, 0, 5, 8, 0, 4, 9, 0, 6, 3, 8] },
];

export function AiScreen() {
  return (
    <>
      <Title>AI tools</Title>
      <div className="grid flex-1 gap-3 sm:grid-cols-3">
        {TOOLS.map(({ name, tokens, unit, sessions, days }, index) => (
          <div key={name} className="border-line flex flex-col rounded-lg border p-4 max-sm:not-first:hidden sm:p-5">
            <p className="font-medium">{name}</p>
            <p className="mt-3 text-3xl font-medium tracking-tight">
              <NumberTicker value={tokens} decimalPlaces={1} />
              {unit}
            </p>
            <p className="text-dim text-xs">tokens · {sessions} sessions</p>
            <div className="mt-4 flex min-h-14 flex-1 items-end gap-1 sm:mt-8">
              {days.map((day, dayIndex) => (
                <motion.i
                  key={dayIndex}
                  className="flex-1 origin-bottom rounded-t-sm bg-(--accent)"
                  style={{ height: `${day * 11}%` }}
                  variants={{
                    hidden: { scaleY: 0 },
                    shown: { scaleY: 1, transition: { delay: 0.2 + index * 0.15 + dayIndex * 0.03 } },
                  }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
      <Toast at={2} title="Claude Code needs you" text="storefront" />
    </>
  );
}

const TEST_LINES = [
  { text: "$ npm run test", className: "text-dim" },
  { text: "✓ lists free rooms", className: "text-good" },
  { text: "✓ cancels a booking", className: "text-good" },
  { text: "✗ refuses two stays that overlap", className: "text-bad" },
  { text: "  expected 201 to equal 409", className: "text-dim" },
];

export function TestsScreen() {
  return (
    <>
      <Title>Tests</Title>
      <div className="border-line flex flex-1 flex-col overflow-hidden rounded-lg border">
        <div className="flex-1 p-4 font-mono text-xs leading-7 whitespace-pre sm:p-5 sm:text-sm sm:leading-8">
          {TEST_LINES.map(({ text, className }, index) => (
            <Arrive key={text} at={0.2 + index * 0.3} className={className}>
              {text}
            </Arrive>
          ))}
        </div>
        <Arrive at={1.8} className="border-line flex items-center justify-between gap-3 border-t p-3 sm:p-4">
          <span className="text-bad flex items-center gap-2 whitespace-nowrap">
            <CircleX className="size-4" /> 1 failed
          </span>
          <motion.span
            variants={{ shown: { scale: [1, 0.94, 1], transition: { delay: 3.1, duration: 0.3 } } }}
            className="text-page relative flex items-center gap-2 rounded-md bg-(--accent) px-3 py-1.5 font-medium whitespace-nowrap"
          >
            <Bot className="size-4" /> Fix with Claude Code
            <motion.span
              className="absolute -right-1 -bottom-3"
              variants={{
                hidden: { x: -220, y: -120, opacity: 0 },
                shown: { x: 0, y: 0, opacity: 1, transition: { delay: 2.2, duration: 0.8 } },
              }}
            >
              <MousePointer2 className="fill-ink stroke-page size-6" />
            </motion.span>
          </motion.span>
        </Arrive>
      </div>
      <Arrive
        at={3.6}
        className="border-line bg-raised absolute right-5 bottom-28 w-64 rounded-lg border p-4 shadow-2xl sm:top-20 sm:right-10 sm:bottom-auto sm:w-80"
      >
        <p className="flex items-center justify-between font-medium">
          Claude Code <Status label="working" tone="wait" />
        </p>
        <p className="text-dim mt-2 font-mono text-xs leading-5">
          Reading the failed test:
          <br />
          refuses two stays that overlap
        </p>
      </Arrive>
    </>
  );
}

const SERVERS = [
  { name: "storefront", address: "localhost:5173" },
  { name: "bookings-api", address: "localhost:3000" },
  { name: "recipe-box", address: "localhost:3001" },
];

const LOG_LINES = [
  "GET  /bookings      200  12ms",
  "POST /bookings      201  31ms",
  "GET  /rooms         200  8ms",
  "GET  /bookings/482  404  3ms",
  "GET  /bookings      200  11ms",
];

export function ServersScreen() {
  return (
    <>
      <div className="flex items-start justify-between">
        <Title>Dev servers</Title>
        <span className="text-page flex items-center gap-2 rounded-md bg-(--accent) px-3 py-1.5 font-medium">
          <Play className="size-3.5" /> Start server
        </span>
      </div>
      <ul className="border-line divide-line divide-y rounded-lg border">
        {SERVERS.map(({ name, address }, index) => (
          <li key={name} className="flex items-center gap-4 px-4 py-3">
            <span className="flex-1 font-medium">{name}</span>
            <span className="text-dim font-mono text-xs max-sm:hidden">{address}</span>
            <ChangingStatus
              at={0.5 + index * 0.4}
              from={{ label: "stopped", tone: "idle" }}
              to={{ label: "running", tone: "good" }}
            />
          </li>
        ))}
      </ul>
      <div className="border-line bg-page mt-4 flex-1 overflow-hidden rounded-lg border p-4 font-mono text-xs leading-7 whitespace-pre sm:text-[0.8rem]">
        <p className="text-dim">bookings-api</p>
        {LOG_LINES.map((line, index) => (
          <Arrive key={line} at={1.6 + index * 0.35} className={line.includes("404") ? "text-bad" : undefined}>
            {line}
          </Arrive>
        ))}
      </div>
    </>
  );
}

const UNPUSHED = [
  { name: "storefront", commits: 7, files: "2 changed files" },
  { name: "bookings-api", commits: 5, files: "1 changed file" },
  { name: "recipe-box", commits: 3, files: "" },
];

export function GitScreen() {
  return (
    <>
      <Title>Not saved anywhere</Title>
      <ul className="grid flex-1 gap-3">
        {UNPUSHED.map(({ name, commits, files }, index) => (
          <li key={name}>
            <Arrive
              at={0.2 + index * 0.3}
              className="border-line flex h-full items-center gap-4 rounded-lg border px-5"
            >
              <span className="flex-1">
                <span className="block text-base font-medium">{name}</span>
                <span className="text-dim">{files}</span>
              </span>
              <span className="text-bad text-4xl font-medium tracking-tight">
                <NumberTicker value={commits} delay={0.3 + index * 0.3} />
              </span>
              <span className="text-dim w-20 leading-tight">commits not pushed</span>
            </Arrive>
          </li>
        ))}
      </ul>
    </>
  );
}

export function LooksScreen({ accent }: { accent: string }) {
  return (
    <>
      <Title>Customize</Title>
      <div className="border-line bg-page flex-1 rounded-lg border p-5 font-mono text-sm leading-8">
        <p className="text-dim">~/.dcc/ui/ui.json</p>
        <pre className="font-mono">
          {`{
  "colors": {
    "dark": {
      "primary": `}
          <span className="rounded bg-(--accent) px-1.5 py-0.5 text-black transition-colors duration-700">
            "{accent}"
          </span>
          {`
    }
  }
}`}
        </pre>
      </div>
      <div className="mt-4 flex items-center gap-3">
        <span className="rounded-md bg-(--accent) px-3 py-1.5 font-medium text-black transition-colors duration-700">
          Save look
        </span>
        <span className="text-dim">Changes show right away</span>
      </div>
    </>
  );
}
