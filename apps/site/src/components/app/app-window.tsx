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
import { useState, type CSSProperties } from "react";
import { Arrive } from "@/components/scene";
import AiPage from "./ai-page";
import ListPage from "./list-page";
import { LIST_PAGES } from "./list-pages";
import { NeedsYouToast, ToolIcon } from "./pieces";
import ServersPage from "./servers-page";
import SettingsPage, { LOOKS } from "./settings-page";
import StatsPage from "./stats-page";
import TerminalPanel, { TERMINALS, type TAnswer, type TTerminalTool } from "./terminal-panel";

type TPage = keyof typeof LIST_PAGES | "stats" | "servers" | "ai" | "settings";

type TNavItem = { page: TPage; icon: LucideIcon; label: string };

const ABOVE_AI: TNavItem[] = [
  { page: "dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { page: "projects", icon: FolderKanban, label: "Projects" },
  { page: "stats", icon: ChartColumn, label: "Stats" },
  { page: "servers", icon: ServerNasIcon, label: "Dev Servers" },
  { page: "ssh", icon: Cable, label: "SSH Servers" },
  { page: "commands", icon: Terminal, label: "Commands" },
  { page: "workflows", icon: Workflow, label: "Workflows" },
];

const IN_AI: TNavItem[] = [
  { page: "ai", icon: LayoutDashboard, label: "AI Overview" },
  { page: "skills", icon: Sparkles, label: "Skills" },
  { page: "subagents", icon: Bot, label: "Subagents" },
  { page: "ai-workflows", icon: ListOrdered, label: "Workflows" },
  { page: "mcp", icon: Plug, label: "MCP servers" },
];

const BELOW_AI: TNavItem[] = [
  { page: "git-accounts", icon: CircleUser, label: "Git Accounts" },
  { page: "settings", icon: Settings, label: "Settings" },
];

const WORKING = "bg-amber-500";
const FINISHED = "bg-sky-500 ring-3 ring-sky-500/30";
const DOTS: Record<TTerminalTool, string> = { "claude-code": WORKING, codex: WORKING, opencode: FINISHED };

const NEEDS_YOU_AT = 1.6;

type NavListProps = { items: TNavItem[]; page: TPage; onOpen: (page: TPage) => void };

function NavList({ items, page: current, onOpen }: NavListProps) {
  return items.map(({ page, icon: Icon, label }) => (
    <li key={page}>
      <button
        aria-current={page === current ? "page" : undefined}
        onClick={() => onOpen(page)}
        className={cn(
          "flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-1.5 text-left",
          page === current ? "bg-[#1d3157] font-medium" : "text-dim hover:bg-raised hover:text-ink",
        )}
      >
        <Icon className="size-4" /> {label}
      </button>
    </li>
  ));
}

function AppWindow() {
  const [page, setPage] = useState<TPage>("ai");
  const [terminal, setTerminal] = useState<TTerminalTool | null>(null);
  const [answer, setAnswer] = useState<TAnswer | null>(null);
  const [isToastClosed, setIsToastClosed] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [look, setLook] = useState(0);

  const openPage = (next: TPage) => {
    setPage(next);
    setIsMenuOpen(false);
  };

  const openTerminal = (tool: TTerminalTool) => {
    setTerminal(tool);
    setIsMenuOpen(false);
    if (tool === "claude-code") setIsToastClosed(true);
  };

  const toggleTerminal = () => (terminal ? setTerminal(null) : openTerminal("claude-code"));

  return (
    <div
      role="group"
      aria-label="DevEye demo"
      style={{ "--accent": LOOKS[look]!.color } as CSSProperties}
      className="border-line bg-page h-full overflow-hidden rounded-xl border text-left shadow-2xl"
    >
      <div className="relative flex h-full [zoom:0.8] flex-col font-[Inter_Variable] text-sm">
        <div className="relative flex min-h-0 flex-1">
          <aside
            className={cn(
              "border-line w-64 shrink-0 flex-col border-r bg-[#0e162b] max-lg:absolute max-lg:inset-y-0 max-lg:left-0 max-lg:z-10 max-lg:shadow-2xl lg:flex",
              isMenuOpen ? "flex" : "hidden",
            )}
          >
            <p className="border-line flex h-14 shrink-0 items-center gap-2 border-b px-5 text-base font-semibold">
              <img src="/logo.svg" alt="" className="size-7" /> DevEye
            </p>
            <ul className="min-h-0 flex-1 [scrollbar-width:none] space-y-1 overflow-y-auto p-3">
              <NavList items={ABOVE_AI} page={page} onOpen={openPage} />
              <li>
                <p className="flex items-center gap-3 px-3 py-2 font-medium">
                  <Bot className="size-4" /> AI <ChevronDown className="ml-auto size-4 rotate-180" />
                </p>
                <ul className="border-line mt-1 ml-5 space-y-0.5 border-l pl-3">
                  <NavList items={IN_AI} page={page} onOpen={openPage} />
                </ul>
              </li>
              <NavList items={BELOW_AI} page={page} onOpen={openPage} />
            </ul>
            <div className="border-line shrink-0 border-t p-3">
              <p className="text-dim flex items-center justify-between pr-2.5 pb-1 pl-3 text-xs font-medium tracking-widest uppercase">
                Terminals <Plus className="text-ink size-3" />
              </p>
              <ul className="space-y-1">
                {TERMINALS.map(({ tool, name, project }) => (
                  <li key={tool}>
                    <button
                      onClick={() => openTerminal(tool)}
                      className={cn(
                        "text-dim hover:bg-raised flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-left",
                        tool === terminal && "bg-raised",
                      )}
                    >
                      <ToolIcon tool={tool} />
                      <span className="min-w-0 flex-1">
                        {name}
                        <span className="block text-xs">{project}</span>
                      </span>
                      <span
                        className={cn(
                          "relative size-2 rounded-full",
                          tool === "claude-code" && answer ? FINISHED : DOTS[tool],
                        )}
                      >
                        {tool === "claude-code" && !answer && (
                          <motion.i
                            className="bg-bad ring-bad/30 absolute inset-0 rounded-full ring-3"
                            variants={{
                              hidden: { opacity: 0 },
                              shown: { opacity: 1, transition: { delay: NEEDS_YOU_AT } },
                            }}
                          />
                        )}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="border-line flex h-14 shrink-0 items-center justify-between gap-4 border-b px-6">
              <button
                aria-label="Menu"
                aria-expanded={isMenuOpen}
                onClick={() => setIsMenuOpen(true)}
                className="cursor-pointer lg:invisible"
              >
                <Menu className="size-4" />
              </button>
              <p className="text-dim text-xs">This is a demo. Click around!</p>
              <button
                aria-label="Terminal"
                aria-expanded={terminal !== null}
                onClick={toggleTerminal}
                className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#33426a] bg-[#33426a]/30 px-3 py-1.5 font-medium hover:bg-[#33426a]/60"
              >
                <SquareTerminal className="size-4" />
                <span className="max-lg:hidden">Terminal</span>
                <span className="text-page rounded-full bg-(--accent) px-1.5 text-xs">3</span>
              </button>
            </div>
            <div key={page} onClick={() => setIsMenuOpen(false)} className="min-h-0 flex-1 overflow-hidden p-4 sm:p-8">
              {page === "ai" && <AiPage />}
              {page === "servers" && <ServersPage />}
              {page === "stats" && <StatsPage />}
              {page === "settings" && <SettingsPage activeLook={look} onPickLook={setLook} />}
              {page in LIST_PAGES && <ListPage {...LIST_PAGES[page as keyof typeof LIST_PAGES]} />}
            </div>
            {terminal ? (
              <TerminalPanel
                tool={terminal}
                answer={answer}
                onAnswer={setAnswer}
                onOpen={openTerminal}
                onClose={() => setTerminal(null)}
              />
            ) : (
              <button
                onClick={toggleTerminal}
                aria-expanded={false}
                className="border-line bg-panel text-dim hover:text-ink flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-t-xl border-t px-3"
              >
                <SquareTerminal className="size-4" /> Terminal <span className="text-xs">· 3 running</span>
                <ChevronUp className="text-ink mr-2 ml-auto size-3" />
              </button>
            )}
          </div>
        </div>
        <div className="border-line flex h-7 shrink-0 items-center gap-1 border-t bg-[#0e162b] px-2">
          <span className="px-2">
            <i className="bg-good block size-2 rounded-full" />
          </span>
          {!answer && (
            <Arrive at={NEEDS_YOU_AT}>
              <button
                onClick={() => openTerminal("claude-code")}
                className="text-page flex h-6 cursor-pointer items-center gap-1 rounded-lg bg-(--accent) px-2 text-xs font-medium"
              >
                <BellRing className="size-3.5" /> 1 needs you
              </button>
            </Arrive>
          )}
          <Moon className="text-dim mr-1.5 ml-auto size-3.5" />
        </div>
        {!isToastClosed && (
          <NeedsYouToast
            at={NEEDS_YOU_AT}
            className="bottom-11"
            onOpen={() => openTerminal("claude-code")}
            onClose={() => setIsToastClosed(true)}
          />
        )}
      </div>
    </div>
  );
}

export default AppWindow;
