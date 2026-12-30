import { BellRing, Bot, CheckCircle2, ExternalLink, RefreshCw, Settings, SquareTerminal, Trash2 } from "lucide-react";
import { motion } from "motion/react";
import { NumberTicker } from "@/components/magicui/number-ticker";
import { Badge, PageIntro, SmallButton, ToolIcon } from "./pieces";
import { RULES, TOOLS } from "./tools";

type TTool = (typeof TOOLS)[number];

function Usage({ tool }: { tool: TTool }) {
  if (!("tokens" in tool)) {
    return <p className="text-dim">{tool.name} doesn't save usage in a format DevEye can read yet.</p>;
  }

  return (
    <div className="space-y-3">
      <div>
        <p className="text-2xl font-semibold">
          <NumberTicker value={tool.tokens} decimalPlaces={1} />
          {tool.unit}
        </p>
        <p className="text-dim text-xs">
          {tool.unitLabel} · <span className="text-ink">{tool.sessions} sessions</span>
        </p>
      </div>
      <div className="space-y-1">
        <p className="text-dim h-4 text-xs">Tokens per day</p>
        <div className="border-line flex h-12 items-end gap-0.5 border-b">
          {tool.days.map((day, index) => (
            <motion.i
              key={index}
              className="bg-accent min-w-0 flex-1 origin-bottom rounded-t-sm"
              style={{ height: `${(day / 9) * 100}%` }}
              variants={{
                hidden: { scaleY: 0 },
                shown: { scaleY: 1, transition: { delay: 0.2 + index * 0.02 } },
              }}
            />
          ))}
        </div>
      </div>
      {"detail" in tool && <p className="text-dim text-xs">{tool.detail}</p>}
      {"cost" in tool && (
        <p>
          <span className="font-medium">{tool.cost}</span>
          <span className="text-dim text-xs"> recorded by {tool.name}</span>
        </p>
      )}
      <ul className="space-y-0.5 text-xs">
        {tool.models.map(({ name, tokens }) => (
          <li key={name} className="flex justify-between gap-2">
            <span className="truncate font-mono">{name}</span>
            <span className="text-dim shrink-0">{tokens}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ToolCard({ tool }: { tool: TTool }) {
  return (
    <li className="bg-panel ring-ink/10 flex flex-col gap-4 rounded-xl p-4 ring-1">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <ToolIcon tool={tool.id} />
          <div className="min-w-0">
            <p className="font-medium">{tool.name}</p>
            <p className="text-dim font-mono text-xs">{tool.command}</p>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <Badge>
            <CheckCircle2 className="size-3 text-emerald-500" /> {tool.version}
          </Badge>
          {"plan" in tool && <Badge tone="outline">{tool.plan}</Badge>}
        </div>
      </div>
      <Usage tool={tool} />
      <div className="flex items-center justify-between gap-2">
        <span className="text-dim flex items-center gap-1.5">
          <BellRing className="size-4" /> Alerts on
        </span>
        <SmallButton variant="ghost">Turn off</SmallButton>
      </div>
      <div className="border-line mt-auto flex items-center justify-between gap-3 border-t pt-3">
        <SmallButton>
          <SquareTerminal /> Open
        </SmallButton>
        <span className="flex items-center gap-2">
          <span className="text-dim inline-flex items-center gap-1 text-xs">
            Docs <ExternalLink className="size-3" />
          </span>
          <span className="grid size-7 place-items-center">
            <Trash2 className="size-4" />
          </span>
        </span>
      </div>
    </li>
  );
}

function AiPage() {
  return (
    <div className="@container space-y-4 font-[Inter_Variable] text-sm">
      <div className="flex flex-col items-start justify-between gap-4 @5xl:flex-row @5xl:items-end">
        <PageIntro
          icon={Bot}
          category="AI"
          title="AI tools"
          description="The AI coding tools on this computer. Usage comes from each tool's history, and cost shows only where the tool records it."
        />
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <span className="flex items-center gap-1">
            <SmallButton variant="ghost">Today</SmallButton>
            <SmallButton variant="ghost">7 days</SmallButton>
            <SmallButton variant="secondary">30 days</SmallButton>
          </span>
          <SmallButton>
            <Settings /> Default AI tool
          </SmallButton>
          <SmallButton>
            <RefreshCw /> Refresh
          </SmallButton>
        </div>
      </div>
      <ul className="grid gap-3 @xl:grid-cols-2 @5xl:grid-cols-4">
        {TOOLS.map((tool) => (
          <ToolCard key={tool.id} tool={tool} />
        ))}
      </ul>
      <div className="space-y-4 pt-4">
        <div>
          <p className="text-lg font-semibold">Global rules</p>
          <p className="text-dim">
            Instructions each tool reads in every project. Copies are marked, so DevEye never replaces a file you wrote.
          </p>
        </div>
        <ul className="divide-line border-line divide-y rounded-xl border">
          {RULES.map(({ id, name, status, path, action }) => (
            <li key={id} className="flex items-center justify-between gap-3 p-4">
              <div className="flex min-w-0 items-start gap-3">
                <ToolIcon tool={id} className="mt-0.5" />
                <div className="min-w-0 space-y-0.5">
                  <p className="text-base font-medium">{name}</p>
                  <p className="text-dim">{status}</p>
                  <p className="text-dim truncate font-mono text-xs">{path}</p>
                </div>
              </div>
              {action && <SmallButton>{action}</SmallButton>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default AiPage;
