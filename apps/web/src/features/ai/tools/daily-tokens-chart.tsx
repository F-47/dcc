import { useState } from "react";
import type { TDailyTokens } from "@deveye/shared";

type Props = {
  daily: TDailyTokens[];
};

const compact = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 });
const shortDate = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });

function dayLabel(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  return shortDate.format(new Date(year, month - 1, day));
}

function DailyTokensChart({ daily }: Props) {
  const [hovered, setHovered] = useState<TDailyTokens | null>(null);
  const highest = Math.max(...daily.map((day) => day.tokens), 1);

  return (
    <figure className="space-y-1">
      <figcaption className="text-muted-foreground h-4 text-xs tabular-nums" aria-hidden>
        {hovered ? `${dayLabel(hovered.date)} · ${compact.format(hovered.tokens)} tokens` : "Tokens per day"}
      </figcaption>
      <div className="border-border flex h-12 items-end gap-0.5 border-b" onMouseLeave={() => setHovered(null)}>
        {daily.map((day) => (
          <div key={day.date} className="flex h-full min-w-0 flex-1 items-end" onMouseEnter={() => setHovered(day)}>
            <div
              className={`bg-primary w-full rounded-t-sm transition-opacity ${
                hovered && hovered.date !== day.date ? "opacity-40" : ""
              }`}
              style={{ height: day.tokens > 0 ? `max(2px, ${(day.tokens / highest) * 100}%)` : 0 }}
            />
          </div>
        ))}
      </div>
      <ul className="sr-only">
        {daily.map((day) => (
          <li key={day.date}>
            {dayLabel(day.date)}: {compact.format(day.tokens)} tokens
          </li>
        ))}
      </ul>
    </figure>
  );
}

export default DailyTokensChart;
