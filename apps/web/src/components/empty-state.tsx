import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type Props = {
  icon: LucideIcon;
  title: string;
  description: ReactNode;
  action?: ReactNode;
};

function EmptyState({ icon: Icon, title, description, action }: Props) {
  return (
    <div className="border-border bg-muted/50 flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed px-8 py-16 text-center">
      <Icon className="text-muted-foreground/60 size-10 [&_path]:stroke-[1.5]" aria-hidden />
      <p className="font-heading text-foreground mt-5 text-xl font-bold">{title}</p>
      <p className="text-muted-foreground mt-3 max-w-[52ch] text-sm leading-relaxed">{description}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export default EmptyState;
