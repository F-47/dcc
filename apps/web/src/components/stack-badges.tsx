import { cn } from "cn";
import { Hammer, Languages, Layers, Package, type LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";

/** The subset of metadata/stack fields needed to render badges. */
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
  className?: string;
  /** Render a quiet placeholder when nothing was detected. */
  showEmpty?: boolean;
};

/**
 * Root detection aggregates monorepo values into comma-joined strings
 * (e.g. "NestJS, React"), so each value becomes its own badge.
 */
function splitValues(value: string | null): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
}

function StackBadges({ stack, className, showEmpty = false }: Props) {
  if (!stack) {
    return showEmpty ? <span className="text-ink-soft text-xs">Not scanned yet</span> : null;
  }

  const sources: TBadgeSource[] = [
    { key: "language", icon: Languages, values: splitValues(stack.language) },
    { key: "framework", icon: Layers, values: splitValues(stack.framework) },
    { key: "build", icon: Hammer, values: splitValues(stack.buildTool) },
    { key: "manager", icon: Package, values: splitValues(stack.packageManager) },
  ];

  const items = sources.flatMap((source) => source.values.map((value) => ({ source, value })));

  if (items.length === 0) {
    return showEmpty ? <span className="text-ink-soft text-xs">Nothing detected</span> : null;
  }

  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {items.map(({ source, value }) => (
        <Badge key={`${source.key}-${value}`} variant="secondary" className="gap-1">
          <source.icon className="size-3" />
          {value}
        </Badge>
      ))}

      {stack.isMonorepo && <Badge variant="outline">Monorepo</Badge>}
    </div>
  );
}

export default StackBadges;
