import { cn } from "cn";
import type { LucideIcon } from "lucide-react";
import { STATE_TONES } from "@/utils/tone";
import { Card } from "./ui/card";

type Props = {
  label: string;
  value: string;
  icon: LucideIcon;
  tone?: string;
};

function OverviewCard({ label, value, icon: Icon, tone = STATE_TONES.neutral }: Props) {
  return (
    <Card className="border-border space-y-3 rounded-xl border p-4">
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <span className={cn("rounded-md border p-1", tone)}>
          <Icon className="size-3.5" />
        </span>
        {label}
      </div>

      <p className="text-foreground truncate text-xl font-semibold">{value}</p>
    </Card>
  );
}

export default OverviewCard;
