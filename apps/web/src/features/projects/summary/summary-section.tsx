import { cn } from "cn";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

type Props = {
  title: string;
  icon?: LucideIcon;
  iconClassName?: string;
  count?: number;
  className?: string;
  children: ReactNode;
};

function SummarySection({
  title,
  icon: Icon,
  iconClassName = "text-muted-foreground",
  count,
  className,
  children,
}: Props) {
  return (
    <section className={cn("bg-card overflow-hidden rounded-xl border", className)}>
      <h2 className="flex items-center gap-2 border-b px-4 py-3 font-semibold">
        {Icon && <Icon className={cn("size-4 shrink-0", iconClassName)} />}
        {title}
        {count !== undefined && <span className="text-muted-foreground text-xs font-normal">{count}</span>}
      </h2>
      {children}
    </section>
  );
}

export default SummarySection;
