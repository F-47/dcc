import { cn } from "cn";
import type { ReactNode } from "react";
import type { TLayoutBar } from "@deveye/shared";
import { measureBars } from "@/utils/measure-bars";
import LayoutItem from "./layout-item";
import type { TNavItem } from "./sidebar";

const WIDE_BAR = 160;

type Props = {
  bars: TLayoutBar[];
  items: TNavItem[];
  homeItem?: TNavItem;
  title?: ReactNode;
  breadcrumb?: ReactNode;
};

function LayoutBars({ bars, ...parts }: Props) {
  const { strip, placed } = measureBars(bars);

  return (
    <>
      {strip > 0 && (
        <div data-tauri-drag-region className="bg-sidebar fixed inset-x-0 top-0 z-40" style={{ height: strip }} />
      )}
      {placed.map(({ side, size, items, insets }, index) => {
        const isVertical = side === "left" || side === "right";
        const shape = !isVertical ? "row" : size >= WIDE_BAR ? "column" : "narrow";
        const opposite = ({ left: "right", right: "left", top: "bottom", bottom: "top" } as const)[side];

        return (
          <div
            key={index}
            data-ui="bar"
            data-side={side}
            data-tauri-drag-region={side === "top" ? "deep" : undefined}
            style={{ ...insets, [opposite]: undefined, [isVertical ? "width" : "height"]: size }}
            className={cn(
              "bg-sidebar text-foreground @container fixed z-40 flex backdrop-blur-xl",
              isVertical ? "flex-col overflow-y-auto" : "items-center gap-1 px-2",
              shape === "narrow" && "items-center gap-1 py-2",
              { left: "border-r", right: "border-l", top: "border-b", bottom: "border-t" }[side],
              side === "top" && index === 0 && "pr-[calc(var(--window-controls-width,0px)+0.5rem)]",
            )}
          >
            {items.map((item, position) => (
              <LayoutItem
                key={`${item}-${position}`}
                item={item}
                shape={shape}
                isAlone={items.length === 1}
                {...parts}
              />
            ))}
          </div>
        );
      })}
    </>
  );
}

export default LayoutBars;
