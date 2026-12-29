import { cn } from "cn";
import {
  Bot,
  ChartColumn,
  CircleUser,
  Folder,
  LayoutDashboard,
  Plus,
  Server,
  Settings,
  SquareTerminal,
  Workflow,
} from "lucide-react";
import type { ReactNode } from "react";

const PAGES = [
  { icon: LayoutDashboard, label: "Dashboard" },
  { icon: Folder, label: "Projects" },
  { icon: ChartColumn, label: "Stats" },
  { icon: Server, label: "Dev Servers" },
  { icon: SquareTerminal, label: "SSH" },
  { icon: Workflow, label: "Workflows" },
  { icon: Bot, label: "AI" },
  { icon: CircleUser, label: "Git Accounts" },
  { icon: Settings, label: "Settings" },
];

const TERMINALS = [
  { tool: "Claude Code", project: "storefront", dot: "bg-bad" },
  { tool: "Codex", project: "bookings-api", dot: "bg-wait" },
  { tool: "OpenCode", project: "recipe-box", dot: "bg-done" },
];

type Props = { page: string; children: ReactNode; className?: string };

function DccWindow({ page, children, className }: Props) {
  return (
    <div
      className={cn(
        "border-line bg-panel flex overflow-hidden rounded-xl border text-left text-sm [--accent:var(--color-ink)]",
        className,
      )}
    >
      <aside className="border-line hidden w-52 shrink-0 flex-col border-r md:flex">
        <p className="border-line flex h-12 items-center gap-2 border-b px-4 font-medium">
          <i className="logo size-4.5" />
          DCC
        </p>
        <ul className="grid gap-0.5 p-2">
          {PAGES.map(({ icon: Icon, label }) => (
            <li
              key={label}
              className={cn(
                "text-dim flex items-center gap-2.5 rounded-md px-2.5 py-1.5",
                label === page && "text-ink bg-raised",
              )}
            >
              <Icon className="size-4" />
              {label}
            </li>
          ))}
        </ul>
        <div className="border-line mt-auto border-t p-4">
          <p className="text-dim flex items-center justify-between text-xs">
            Terminals <Plus className="size-3.5" />
          </p>
          <ul className="mt-3 grid gap-2.5">
            {TERMINALS.map(({ tool, project, dot }) => (
              <li key={tool} className="flex items-center justify-between leading-tight">
                <span>
                  {tool}
                  <span className="text-dim block text-xs">{project}</span>
                </span>
                <i className={cn("size-2 rounded-full", dot)} />
              </li>
            ))}
          </ul>
        </div>
      </aside>
      <div className="relative flex min-w-0 flex-1 flex-col p-5 sm:p-7">{children}</div>
    </div>
  );
}

export default DccWindow;
