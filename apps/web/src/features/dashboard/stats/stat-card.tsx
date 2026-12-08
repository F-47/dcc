import { cn } from "cn";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";

type Props = {
  title: string;
  icon: LucideIcon;
  className?: string;
  children: ReactNode;
};

function StatCard({ title, icon: Icon, className, children }: Props) {
  return (
    <Card className={cn("gap-3 p-4", className)}>
      <h3 className="text-muted-foreground flex items-center gap-2 text-sm">
        <Icon className="size-4" aria-hidden />
        {title}
      </h3>
      {children}
    </Card>
  );
}

export default StatCard;
