import type { GitBranch } from "lucide-react";

function OverviewCard({ label, value, icon: Icon }: { label: string; value: string; icon: typeof GitBranch }) {
  return (
    <div className="border-paper-line space-y-3 rounded-xl border p-4">
      <div className="text-ink-soft flex items-center gap-2 text-sm">
        <Icon className="size-4" />
        {label}
      </div>
      <p className="text-ink truncate text-xl font-semibold">{value}</p>
    </div>
  );
}

export default OverviewCard;
