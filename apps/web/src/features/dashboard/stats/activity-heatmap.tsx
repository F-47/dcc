import type { THeatmapDay } from "@dcc/shared";
import { cn } from "cn";
import { CalendarDays } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { formatDate } from "@/utils/date";
import { pluralize } from "@/utils/pluralize";
import StatCard from "./stat-card";

type Props = {
  days: THeatmapDay[];
};

const DAYS_PER_WEEK = 7;
const LEVEL_CLASSES = ["bg-muted", "bg-primary/25", "bg-primary/50", "bg-primary/75", "bg-primary"];
const WEEKDAY_LABELS = ["Mon", "", "Wed", "", "Fri", "", ""];
const COLUMN = "grid grid-rows-[1rem_repeat(7,1rem)] gap-1";

function toUtcMidnight(day: string) {
  return `${day}T00:00:00Z`;
}

function splitIntoWeeks(days: THeatmapDay[]) {
  return Array.from({ length: Math.ceil(days.length / DAYS_PER_WEEK) }, (_, week) =>
    days.slice(week * DAYS_PER_WEEK, (week + 1) * DAYS_PER_WEEK),
  );
}

function monthLabel(weeks: THeatmapDay[][], index: number) {
  const month = formatDate(toUtcMidnight(weeks[index][0].date), "calendarMonth");
  const previousMonth = index > 0 ? formatDate(toUtcMidnight(weeks[index - 1][0].date), "calendarMonth") : null;

  return month === previousMonth ? "" : month;
}

function HeatmapSquare({ day }: { day: THeatmapDay }) {
  return (
    <Tooltip>
      <TooltipTrigger render={<div className={cn("size-4 rounded-sm", LEVEL_CLASSES[day.level])} />} />
      <TooltipContent>
        {pluralize(day.count, "commit")} on {formatDate(toUtcMidnight(day.date), "calendarWeekday")}
      </TooltipContent>
    </Tooltip>
  );
}

function ActivityHeatmap({ days }: Props) {
  const weeks = splitIntoWeeks(days);
  const total = days.reduce((sum, { count }) => sum + count, 0);

  return (
    <StatCard title="Activity in the last 12 weeks" icon={CalendarDays} className="sm:col-span-2 lg:col-span-3">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div
          role="img"
          aria-label={`${pluralize(total, "commit")} in the last 12 weeks`}
          className="text-muted-foreground flex gap-1 text-[10px] leading-4"
        >
          <div className={cn(COLUMN, "pr-1")}>
            <span />
            {WEEKDAY_LABELS.map((label, index) => (
              <span key={index}>{label}</span>
            ))}
          </div>
          {weeks.map((week, index) => (
            <div key={week[0].date} className={COLUMN}>
              <span className="w-4 overflow-visible whitespace-nowrap">{monthLabel(weeks, index)}</span>
              {week.map((day) => (
                <HeatmapSquare key={day.date} day={day} />
              ))}
            </div>
          ))}
        </div>

        <div className="space-y-2 text-right">
          <p className="text-sm">
            <span className="text-2xl font-semibold tabular-nums">{total}</span>{" "}
            <span className="text-muted-foreground">{total === 1 ? "commit" : "commits"}</span>
          </p>
          <div className="text-muted-foreground flex items-center gap-1 text-xs" aria-hidden>
            Less
            {LEVEL_CLASSES.map((levelClass) => (
              <span key={levelClass} className={cn("size-3 rounded-sm", levelClass)} />
            ))}
            More
          </div>
        </div>
      </div>
    </StatCard>
  );
}

export default ActivityHeatmap;
