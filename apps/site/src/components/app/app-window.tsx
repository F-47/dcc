import { cn } from "cn";
import {
  BellRing,
  Bot,
  Cable,
  ChartColumn,
  ChevronDown,
  ChevronUp,
  CircleUser,
  FolderKanban,
  LayoutDashboard,
  ListOrdered,
  Maximize2,
  Menu,
  Moon,
  Plug,
  Plus,
  ServerNasIcon,
  Settings,
  Sparkles,
  SquareTerminal,
  Terminal,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import { motion } from "motion/react";
import type { ReactNode } from "react";
import { Arrive } from "@/components/scene";
import { NeedsYouToast, ToolIcon } from "./pieces";

type TNavItem = { icon: LucideIcon; label: string };

const ABOVE_AI: TNavItem[] = [
  { icon: LayoutDashboard, label: "Dashboard" },
  { icon: FolderKanban, label: "Projects" },
  { icon: ChartColumn, label: "Stats" },
  { icon: ServerNasIcon, label: "Dev Servers" },
  { icon: Cable, label: "SSH" },
  { icon: Terminal, label: "Commands" },
  { icon: Workflow, label: "Workflows" },
];

const IN_AI: TNavItem[] = [
  { icon: LayoutDashboard, label: "AI Overview" },
  { icon: Sparkles, label: "Skills" },
  { icon: Bot, label: "Subagents" },
  { icon: ListOrdered, label: "Workflows" },
  { icon: Plug, label: "MCP servers" },
];

const BELOW_AI: TNavItem[] = [
  { icon: CircleUser, label: "Git Accounts" },
  { icon: Settings, label: "Settings" },
];

const WORKING = "bg-amber-500";

const TERMINALS = [
  { tool: "codex", name: "Codex", project: "bookings-api", dot: WORKING },
  { tool: "opencode", name: "OpenCode", project: "recipe-box", dot: "bg-sky-500 ring-3 ring-sky-500/30" },
];

const NEEDS_YOU_AT = 1.6;

function NavItem({ icon: Icon, label, isActive }: TNavItem & { isActive?: boolean }) {
  return (
    <li
      className={cn("flex items-center gap-3 rounded-lg px-3 py-2", isActive ? "bg-[#1d3157] font-medium" : "text-dim")}
    >
      <Icon className="size-4" /> {label}
    </li>
  );
}

type TerminalRowProps = { tool: string; name: string; project: string; children: ReactNode };

function TerminalRow({ tool, name, project, children }: TerminalRowProps) {
  return (
    <li className="text-dim flex items-center gap-3 px-3 py-2">
      <ToolIcon tool={tool} />
      <span className="min-w-0 flex-1">
        {name}
        <span className="block text-xs">{project}</span>
      </span>
      {children}
    </li>
  );
}

type Props = { children: ReactNode };

function AppWindow({ children }: Props) {
  return (
    <div className="border-line bg-page h-full overflow-hidden rounded-xl border text-left shadow-2xl">
      <div className="relative flex h-full [zoom:0.8] flex-col font-[Inter_Variable] text-sm">
        <div className="flex min-h-0 flex-1">
          <aside className="border-line hidden w-64 shrink-0 flex-col border-r bg-[#0e162b] lg:flex">
            <p className="border-line flex h-14 shrink-0 items-center gap-2 border-b px-5 text-base font-semibold">
              <img src="/logo.svg" alt="" className="size-7" /> DevEye
            </p>
            <ul className="min-h-0 flex-1 space-y-1 overflow-hidden p-3">
              {ABOVE_AI.map((item) => (
                <NavItem key={item.label} {...item} />
              ))}
              <li>
                <p className="flex items-center gap-3 px-3 py-2 font-medium">
                  <Bot className="size-4" /> AI <ChevronDown className="ml-auto size-4 rotate-180" />
                </p>
                <ul className="border-line mt-1 ml-5 space-y-1 border-l pl-3">
                  {IN_AI.map((item, index) => (
                    <NavItem key={item.label} {...item} isActive={index === 0} />
                  ))}
                </ul>
              </li>
              {BELOW_AI.map((item) => (
                <NavItem key={item.label} {...item} />
              ))}
            </ul>
            <div className="border-line shrink-0 border-t p-3">
              <p className="text-dim flex items-center justify-between pr-2.5 pb-1 pl-3 text-xs font-medium tracking-widest uppercase">
                Terminals <Plus className="text-ink size-3" />
              </p>
              <ul className="space-y-1">
                <TerminalRow tool="claude-code" name="Claude Code" project="storefront">
                  <span className={cn("relative size-2 rounded-full", WORKING)}>
                    <motion.i
                      className="bg-bad ring-bad/30 absolute inset-0 rounded-full ring-3"
                      variants={{
                        hidden: { opacity: 0 },
                        shown: { opacity: 1, transition: { delay: NEEDS_YOU_AT } },
                      }}
                    />
                  </span>
                </TerminalRow>
                {TERMINALS.map(({ dot, ...terminal }) => (
                  <TerminalRow key={terminal.tool} {...terminal}>
                    <i className={cn("size-2 rounded-full", dot)} />
                  </TerminalRow>
                ))}
              </ul>
            </div>
          </aside>
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="border-line flex h-14 shrink-0 items-center justify-between border-b px-6">
              <Menu className="size-4 lg:invisible" />
              <span className="flex items-center gap-2 rounded-lg border border-[#33426a] bg-[#33426a]/30 px-3 py-1.5 font-medium">
                <SquareTerminal className="size-4" />
                <span className="max-lg:hidden">Terminal</span>
                <span className="bg-accent text-page rounded-full px-1.5 text-xs">3</span>
              </span>
            </div>
            <div className="min-h-0 flex-1 overflow-hidden p-4 sm:p-8">{children}</div>
            <p className="border-line bg-panel text-dim flex h-10 shrink-0 items-center gap-1.5 rounded-t-xl border-t px-3">
              <SquareTerminal className="size-4" /> Terminal <span className="text-xs">· 3 running</span>
              <Maximize2 className="text-ink ml-auto size-3" />
              <ChevronUp className="text-ink mx-2 size-3" />
            </p>
          </div>
        </div>
        <div className="border-line flex h-7 shrink-0 items-center gap-1 border-t bg-[#0e162b] px-2">
          <span className="px-2">
            <i className="bg-good block size-2 rounded-full" />
          </span>
          <Arrive
            at={NEEDS_YOU_AT}
            className="bg-accent text-page flex h-6 items-center gap-1 rounded-lg px-2 text-xs font-medium"
          >
            <BellRing className="size-3.5" /> 1 needs you
          </Arrive>
          <Moon className="text-dim mr-1.5 ml-auto size-3.5" />
        </div>
        <NeedsYouToast at={NEEDS_YOU_AT} className="bottom-11" />
      </div>
    </div>
  );
}

export default AppWindow;
