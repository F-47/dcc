import type { LucideIcon } from "lucide-react";

type Props = {
  icon: LucideIcon;
  category: string;
  title: string;
  description: string;
};

function PageIntro({ icon: Icon, category, title, description }: Props) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2">
        <Icon className="text-muted-foreground size-5" />
        <span className="text-muted-foreground text-xs font-medium tracking-widest uppercase">{category}</span>
      </div>
      <h1 className="text-foreground text-2xl font-semibold tracking-tight">{title}</h1>
      <p className="text-muted-foreground text-sm">{description}</p>
    </div>
  );
}

export default PageIntro;
