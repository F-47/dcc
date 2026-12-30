import { cn } from "cn";
import {
  CalendarDays,
  ChartColumn,
  CloudOff,
  Code,
  Flame,
  GitCommitHorizontal,
  ListTodo,
  RefreshCw,
  type LucideIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { NumberTicker } from "@/components/magicui/number-ticker";
import { Arrive } from "@/components/scene";
import { PageIntro, SmallButton } from "./pieces";

const LEVELS = ["bg-raised", "bg-accent/25", "bg-accent/50", "bg-accent/75", "bg-accent"];
const WEEKS = [
  "0120100",
  "1302400",
  "2010310",
  "0432100",
  "1203040",
  "3120200",
  "0243100",
  "1034210",
  "2401300",
  "0312420",
  "3240100",
  "2430000",
];
const MONTHS: Record<number, string> = { 0: "Oct", 4: "Nov", 8: "Dec" };
const WEEKDAYS = ["Mon", "", "Wed", "", "Fri", "", ""];
const COLUMN = "grid grid-rows-[1rem_repeat(7,1rem)] gap-1";

const LANGUAGES = [
  { language: "TypeScript", count: 6 },
  { language: "Python", count: 2 },
  { language: "Rust", count: 1 },
];

const UNSAVED = [
  { name: "storefront", detail: "2 changed files · 7 unpushed commits" },
  { name: "bookings-api", detail: "1 changed file · 5 unpushed commits" },
  { name: "recipe-box", detail: "3 unpushed commits" },
];

type StatCardProps = { title: string; icon: LucideIcon; children: ReactNode; className?: string };

function StatCard({ title, icon: Icon, children, className }: StatCardProps) {
  return (
    <div className={cn("bg-panel ring-ink/10 flex flex-col gap-3 rounded-xl p-4 ring-1", className)}>
      <p className="text-dim flex items-center gap-2">
        <Icon className="size-4" /> {title}
      </p>
      {children}
    </div>
  );
}

function ActivityCard() {
  return (
    <StatCard title="Activity in the last 12 weeks" icon={CalendarDays} className="@lg:col-span-2 @3xl:col-span-3">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="text-dim flex gap-1 text-[10px] leading-4">
          <div className={cn(COLUMN, "pr-1")}>
            <span />
            {WEEKDAYS.map((label, index) => (
              <span key={index}>{label}</span>
            ))}
          </div>
          {WEEKS.map((week, weekIndex) => (
            <div key={weekIndex} className={COLUMN}>
              <span className="w-4 whitespace-nowrap">{MONTHS[weekIndex]}</span>
              {[...week].map((level, day) => (
                <i key={day} className={cn("size-4 rounded-sm", LEVELS[Number(level)])} />
              ))}
            </div>
          ))}
        </div>
        <div className="space-y-2 text-right">
          <p>
            <span className="text-2xl font-semibold">214</span> <span className="text-dim">commits</span>
          </p>
          <p className="text-dim flex items-center gap-1 text-xs">
            Less
            {LEVELS.map((level) => (
              <i key={level} className={cn("size-3 rounded-sm", level)} />
            ))}
            More
          </p>
        </div>
      </div>
    </StatCard>
  );
}

function StatsPage() {
  return (
    <div className="@container font-[Inter_Variable] text-sm">
      <div className="space-y-4 lg:animate-[scroll-to-unsaved_0.9s_1.2s_ease-in-out_both] motion-reduce:lg:-translate-y-24 motion-reduce:lg:animate-none">
        <div className="flex flex-col items-start justify-between gap-4 @lg:flex-row @lg:items-end">
          <PageIntro
            icon={ChartColumn}
            category="Workspace"
            title="Stats"
            description="Commits, streaks, languages and unfinished work across all your projects."
          />
          <div className="flex shrink-0 items-center gap-2">
            <span className="text-dim text-xs">Updated 1 minute ago</span>
            <SmallButton className="h-8 text-sm">
              <RefreshCw /> Refresh
            </SmallButton>
          </div>
        </div>
        <div className="grid gap-4 @lg:grid-cols-2 @3xl:grid-cols-3">
          <ActivityCard />
          <StatCard title="Commits this week" icon={GitCommitHorizontal}>
            <p className="text-3xl font-semibold">23</p>
            <p className="text-good">▲ 6 vs last week</p>
          </StatCard>
          <StatCard title="Commit streak" icon={Flame}>
            <p className="text-3xl font-semibold">5 days</p>
            <p className="text-dim">Best 11 days in 12 weeks</p>
          </StatCard>
          <StatCard title="Languages" icon={Code}>
            <ul className="space-y-2">
              {LANGUAGES.map(({ language, count }) => (
                <li key={language} className="grid grid-cols-[6rem_1fr_auto] items-center gap-3">
                  {language}
                  <span className="bg-raised h-2 overflow-hidden rounded-full">
                    <i className="bg-accent block h-full rounded-full" style={{ width: `${(count / 6) * 100}%` }} />
                  </span>
                  <span className="text-dim">{count}</span>
                </li>
              ))}
            </ul>
          </StatCard>
          <StatCard title="Not saved anywhere" icon={CloudOff} className="@max-lg:order-first @3xl:col-span-2">
            <ul>
              {UNSAVED.map(({ name, detail }, index) => (
                <li key={name} className="py-1.5">
                  <Arrive at={1.8 + index * 0.35}>
                    <p className="font-medium">{name}</p>
                    <p className="text-dim text-xs">{detail}</p>
                  </Arrive>
                </li>
              ))}
            </ul>
          </StatCard>
          <StatCard title="Todos" icon={ListTodo}>
            <p>
              <span className="text-3xl font-semibold">
                <NumberTicker value={8} />
              </span>{" "}
              <span className="text-dim">done this week</span>
            </p>
            <div className="space-y-1">
              <p className="text-dim text-xs font-medium uppercase">Overdue</p>
              <p className="font-medium">Fix the empty state</p>
              <p className="text-dim text-xs">storefront · due Dec 28, 2026</p>
            </div>
          </StatCard>
        </div>
      </div>
    </div>
  );
}

export default StatsPage;
