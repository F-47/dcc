import { Flame } from "lucide-react";
import type { TStats } from "@deveye/shared";
import { pluralize } from "@/utils/pluralize";
import StatCard from "./stat-card";

type Props = {
  streak: TStats["streak"];
};

function StreakCard({ streak: { current, best } }: Props) {
  return (
    <StatCard title="Commit streak" icon={Flame}>
      <p className="text-3xl font-semibold tabular-nums">{pluralize(current, "day")}</p>
      <p className="text-muted-foreground text-sm">
        {best > 0 ? `Best ${pluralize(best, "day")} in 12 weeks` : "No commits in the last 12 weeks"}
      </p>
    </StatCard>
  );
}

export default StreakCard;
