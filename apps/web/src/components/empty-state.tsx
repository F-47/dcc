import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type EmptyStateProps = {
  icon: LucideIcon;
  title: string;
  description: ReactNode;
  action?: ReactNode;
};

function EmptyState({ icon: Icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="border-paper-line bg-paper-deep/50 flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed px-8 py-16 text-center">
      <Icon className="text-ink-soft/60 size-10 [&_path]:stroke-[1.5]" aria-hidden />
      <p className="font-draft text-ink mt-5 text-xl font-bold">{title}</p>
      <p className="text-ink-soft mt-3 max-w-[52ch] text-sm leading-relaxed">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export default EmptyState;
