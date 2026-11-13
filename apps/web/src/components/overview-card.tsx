import type { LucideIcon } from "lucide-react";
import { Card } from "./ui/card";

type Props = {
  label: string;
  value: string;
  icon: LucideIcon;
};

function OverviewCard({ label, value, icon: Icon }: Props) {
  return (
    <Card className="border-border space-y-3 rounded-xl border p-4">
      <div className="text-muted-foreground flex items-center gap-2 text-sm">
        <Icon className="size-4" />
        {label}
      </div>

      <p className="text-foreground truncate text-xl font-semibold">{value}</p>
    </Card>
  );
}

export default OverviewCard;
