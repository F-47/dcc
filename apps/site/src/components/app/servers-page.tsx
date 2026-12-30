import { cn } from "cn";
import { ExternalLink, Play, Plus, RefreshCw, RotateCw, ScrollText, Server, Square, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { NumberTicker } from "@/components/magicui/number-ticker";
import { Badge, PageIntro, SmallButton, Swap } from "./pieces";

const COLUMNS = "@3xl:grid @3xl:grid-cols-[96px_minmax(0,1fr)_140px_64px_110px_300px] @3xl:items-center @3xl:gap-4";

const SERVERS = [
  { project: "storefront", script: "dev", command: "pnpm run dev", address: "localhost:5173", pid: 18244 },
  { project: "bookings-api", script: "start:dev", command: "npm run start:dev", address: "localhost:3000", pid: 21560 },
  { project: "recipe-box", script: "dev", command: "pnpm run dev", address: "localhost:3001", pid: 9312 },
];

const startedAt = (index: number) => 0.8 + index * 0.6;

type StatProps = { label: string; icon: ReactNode; children: ReactNode };

function Stat({ label, icon, children }: StatProps) {
  return (
    <span className="flex items-center gap-2">
      {icon}
      <span className="text-dim">{label}</span>
      <span className="font-semibold">{children}</span>
    </span>
  );
}

function ServersPage() {
  return (
    <div className="@container space-y-4 font-[Inter_Variable] text-sm">
      <div className="flex flex-col items-start justify-between gap-4 @lg:flex-row @lg:items-end">
        <PageIntro
          icon={Server}
          category="Development"
          title="Dev Servers"
          description="Manage development servers running across your projects."
        />
        <SmallButton variant="primary" className="h-8 text-sm">
          <Plus /> Start server
        </SmallButton>
      </div>
      <div className="border-line bg-panel flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border p-4">
        <Stat label="Total servers" icon={<Server className="text-dim size-4" />}>
          3
        </Stat>
        <Stat label="Running" icon={<i className="size-2 rounded-full bg-emerald-500" />}>
          <NumberTicker value={3} delay={0.8} />
        </Stat>
        <Stat label="Stopped" icon={<i className="bg-dim size-2 rounded-full" />}>
          <NumberTicker value={3} direction="down" delay={0.8} />
        </Stat>
        <SmallButton className="ml-auto">
          <RefreshCw /> Refresh
        </SmallButton>
      </div>
      <div className="border-line bg-panel overflow-hidden rounded-xl border">
        <div className={cn("border-line text-dim hidden border-b px-5 py-3 text-xs font-medium", COLUMNS)}>
          <span>Status</span>
          <span>Server</span>
          <span>Address</span>
          <span>PID</span>
          <span>Started</span>
          <span className="text-right">Actions</span>
        </div>
        <ul className="divide-line divide-y">
          {SERVERS.map(({ project, script, command, address, pid }, index) => (
            <li key={project} className={cn("flex flex-col gap-3 px-5 py-4", COLUMNS)}>
              <Swap
                at={startedAt(index)}
                before={<Badge tone="stopped">stopped</Badge>}
                after={<Badge tone="running">running</Badge>}
              />
              <div className="min-w-0">
                <p className="truncate font-medium">
                  <span className="text-dim">{project} / </span>
                  {script}
                </p>
                <p className="text-dim truncate font-mono text-xs">{command}</p>
              </div>
              <Swap
                at={startedAt(index)}
                className="font-mono text-xs"
                before={<span className="text-dim">{address}</span>}
                after={
                  <span className="inline-flex items-center gap-1 text-(--accent)">
                    {address} <ExternalLink className="size-3" />
                  </span>
                }
              />
              <span className="@max-3xl:hidden">{pid}</span>
              <span className="text-dim text-xs @max-3xl:hidden">
                Dec 30, 2026,
                <br />
                9:00 AM
              </span>
              <div className="flex gap-2 @3xl:justify-end">
                <Swap
                  at={startedAt(index)}
                  className="@3xl:justify-items-end"
                  before={
                    <span className="flex gap-2">
                      <SmallButton>
                        <ScrollText /> Logs
                      </SmallButton>
                      <SmallButton>
                        <Play /> Run again
                      </SmallButton>
                    </span>
                  }
                  after={
                    <span className="flex gap-2">
                      <SmallButton>
                        <ScrollText /> Logs
                      </SmallButton>
                      <SmallButton>
                        <RotateCw /> Restart
                      </SmallButton>
                      <SmallButton>
                        <Square /> Stop
                      </SmallButton>
                    </span>
                  }
                />
                <span className="text-dim grid size-7 place-items-center">
                  <Trash2 className="size-4" />
                </span>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default ServersPage;
