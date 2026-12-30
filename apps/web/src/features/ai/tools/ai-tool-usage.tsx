import { AI_TOOL_NAMES, type TAiToolUsage } from "@deveye/shared";
import { formatDate } from "@/utils/date";
import { pluralize } from "@/utils/pluralize";
import DailyTokensChart from "./daily-tokens-chart";

type Props = {
  usage: TAiToolUsage;
  days: number;
  since: string;
};

const compact = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 });
const dollars = new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" });

function AiToolUsage({ usage, days, since }: Props) {
  const name = AI_TOOL_NAMES[usage.tool];
  const { breakdown } = usage;

  const historyIsShorter = usage.historySince !== null && usage.historySince > since;

  if (!usage.readable) {
    return <p className="text-muted-foreground text-sm">{name} doesn't save usage in a format DevEye can read yet.</p>;
  }

  if (usage.sessions === 0) {
    return (
      <p className="text-muted-foreground text-sm">No sessions {days === 1 ? "today" : `in the last ${days} days`}.</p>
    );
  }

  return (
    <div className="space-y-3">
      <div>
        <p className="text-2xl font-semibold tabular-nums">
          {compact.format(breakdown ? breakdown.input + breakdown.output : usage.totalTokens)}
        </p>
        <p className="text-muted-foreground text-xs">
          {breakdown ? "tokens in and out" : "tokens"} ·{" "}
          <span className="text-foreground">{pluralize(usage.sessions, "session")}</span>
        </p>
      </div>

      {usage.daily.length > 1 && <DailyTokensChart daily={usage.daily} />}

      {breakdown && breakdown.cacheRead + breakdown.cacheWrite > 0 && (
        <p className="text-muted-foreground text-xs">
          Cache: {compact.format(breakdown.cacheRead)} read · {compact.format(breakdown.cacheWrite)} written
        </p>
      )}

      {usage.costUsd !== null && (
        <p className="text-sm">
          <span className="font-medium tabular-nums">{dollars.format(usage.costUsd)}</span>
          <span className="text-muted-foreground text-xs"> recorded by {name}</span>
        </p>
      )}

      {usage.models.length > 0 && (
        <ul className="space-y-0.5 text-xs">
          {usage.models.map((model) => (
            <li key={model.model} className="flex justify-between gap-2">
              <span className="truncate font-mono" title={model.model}>
                {model.model}
              </span>
              <span className="text-muted-foreground shrink-0 tabular-nums">{compact.format(model.tokens)}</span>
            </li>
          ))}
        </ul>
      )}

      {historyIsShorter && usage.historySince && (
        <p className="text-muted-foreground text-xs">
          History on this computer starts {formatDate(usage.historySince, "date")}.
        </p>
      )}
    </div>
  );
}

export default AiToolUsage;
