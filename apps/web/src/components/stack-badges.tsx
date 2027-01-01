import { cn } from "cn";
import { Boxes, Hammer, Languages, Layers, Package, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { pluralize } from "@/utils/pluralize";

type TStackInfo = {
  language: string | null;
  framework: string | null;
  buildTool: string | null;
  packageManager: string | null;
  isMonorepo?: boolean;
};

type TBadgeSource = {
  key: string;
  icon: LucideIcon;
  values: string[];
};

type Props = {
  stack: TStackInfo | null;
  appCount?: number;
  className?: string;
  showEmpty?: boolean;
  maxItems?: number;
};

function splitValues(value: string | null): string[] {
  if (!value) return [];

  return value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

function StackBadges({ stack, appCount = 0, className, showEmpty = false, maxItems }: Props) {
  if (!stack) {
    return showEmpty ? <span className="text-muted-foreground text-xs">Not scanned yet</span> : null;
  }

  const sources: TBadgeSource[] = [
    { key: "language", icon: Languages, values: splitValues(stack.language) },
    { key: "framework", icon: Layers, values: splitValues(stack.framework) },
    { key: "build", icon: Hammer, values: splitValues(stack.buildTool) },
    { key: "manager", icon: Package, values: splitValues(stack.packageManager) },
  ];

  const items = sources.flatMap((source) => source.values.map((value) => ({ source, value })));

  if (stack.isMonorepo) {
    items.push({
      source: {
        key: "monorepo",
        icon: Layers,
        values: [],
      },
      value: "Monorepo",
    });
  } else if (appCount > 1) {
    items.push({ source: { key: "apps", icon: Boxes, values: [] }, value: pluralize(appCount, "app") });
  }

  if (items.length === 0) {
    return showEmpty ? <span className="text-muted-foreground text-xs">Nothing detected</span> : null;
  }

  const visibleItems = maxItems !== undefined ? items.slice(0, maxItems) : items;
  const remainingCount = items.length - visibleItems.length;

  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {visibleItems.map(({ source, value }) => (
        <Badge key={`${source.key}-${value}`} variant="secondary" className="gap-1">
          <source.icon className="size-3" />
          {value}
        </Badge>
      ))}

      {remainingCount > 0 && <Badge variant="outline">+{remainingCount}</Badge>}
    </div>
  );
}

export default StackBadges;
