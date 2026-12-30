import { cn } from "cn";
import { GitCommitHorizontal } from "lucide-react";
import type { TStats } from "@deveye/shared";
import StatCard from "./stat-card";

type Props = {
  commits: TStats["commits"];
};

function describeChange(change: number) {
  if (change === 0) return "Same as last week";

  return `${change > 0 ? "▲" : "▼"} ${Math.abs(change)} vs last week`;
}

function CommitsCard({ commits: { thisWeek, lastWeek } }: Props) {
  const change = thisWeek - lastWeek;

  return (
    <StatCard title="Commits this week" icon={GitCommitHorizontal}>
      <p className="text-3xl font-semibold tabular-nums">{thisWeek}</p>
      <p className={cn("text-sm", change > 0 ? "text-success" : "text-muted-foreground")}>{describeChange(change)}</p>
    </StatCard>
  );
}

export default CommitsCard;
