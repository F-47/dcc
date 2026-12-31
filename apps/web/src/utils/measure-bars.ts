import { barSize, type TLayoutBar, type TLayoutSide } from "@deveye/shared";
import { IS_DESKTOP_APP } from "./is-desktop-app";

export const WIDE_WINDOW = "(width >= 64rem)";

// Keeps the desktop app's window buttons free when no bar runs along the top.
const WINDOW_STRIP = 56;

type TInsets = Record<TLayoutSide, number>;

export function measureBars(bars: TLayoutBar[]) {
  const strip = IS_DESKTOP_APP && bars[0]?.side !== "top" ? WINDOW_STRIP : 0;
  const page: TInsets = { top: strip, bottom: 0, left: 0, right: 0 };

  const placed = bars.map((bar) => {
    const insets = { ...page };
    const size = barSize(bar);
    page[bar.side] += size;
    return { ...bar, size, insets };
  });

  return { strip, placed, page };
}
