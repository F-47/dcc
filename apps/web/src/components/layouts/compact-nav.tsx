import { cn } from "cn";
import { Link } from "react-router";
import Logo from "@/components/logo";
import CompactMenu from "./compact-menu";
import type { TNavItem } from "./sidebar";

type Props = {
  items: TNavItem[];
  isVertical?: boolean;
};

function CompactNav({ items, isVertical = false }: Props) {
  return (
    <div
      data-ui={isVertical ? "sidebar" : undefined}
      className={cn(
        "hidden items-center gap-1 lg:flex",
        isVertical
          ? "border-border bg-sidebar sticky top-0 h-[calc(100dvh-var(--status-bar-height))] w-(--navigation-width) shrink-0 flex-col overflow-y-auto border-r pb-3"
          : "min-w-0",
      )}
    >
      <Link
        to="/"
        aria-label="DevEye"
        className={cn("flex shrink-0 items-center justify-center", isVertical ? "h-14" : "mr-3")}
      >
        <Logo className="size-7" />
      </Link>

      <CompactMenu items={items} isVertical={isVertical} />
    </div>
  );
}

export default CompactNav;
