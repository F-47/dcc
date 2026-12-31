import { z } from "zod";
import { uiCommandIdSchema } from "./ui-commands.js";

export const STATUS_BAR_ITEMS = ["agent", "git-account", "commands", "editor", "theme"] as const;

export const LAYOUT_ITEMS = [
  "logo",
  "menu",
  "breadcrumb",
  "terminals",
  "waiting",
  ...STATUS_BAR_ITEMS,
  "space",
] as const;

export const LAYOUT_SIDES = ["top", "bottom", "left", "right"] as const;

export const FLOATING_CORNERS = ["top-left", "top-right", "bottom-left", "bottom-right"] as const;

export type TStatusBarItem = (typeof STATUS_BAR_ITEMS)[number];
export type TLayoutSide = (typeof LAYOUT_SIDES)[number];
export type TFloatingCorner = (typeof FLOATING_CORNERS)[number];

export const BAR_SIZES: Record<TLayoutSide, { usual: number; min: number; max: number }> = {
  top: { usual: 56, min: 36, max: 160 },
  bottom: { usual: 36, min: 28, max: 160 },
  left: { usual: 256, min: 48, max: 480 },
  right: { usual: 256, min: 48, max: 480 },
};

export const LAYOUT_BARS_MAX = 8;
// The page keeps at least 400 of the 1024 pixels of the smallest window that shows bars.
export const LAYOUT_WIDTH_MAX = 624;
export const LAYOUT_HEIGHT_MAX = 280;

const barSchema = z
  .strictObject({
    side: z.enum(LAYOUT_SIDES),
    size: z.int().optional(),
    items: z.array(z.union([z.enum(LAYOUT_ITEMS), z.templateLiteral(["mod:", uiCommandIdSchema])])).max(16),
  })
  .superRefine(({ side, size }, context) => {
    const { min, max } = BAR_SIZES[side];
    if (size === undefined || (size >= min && size <= max)) return;
    context.addIssue({ code: "custom", path: ["size"], message: `Use ${min} to ${max} pixels for the ${side} side` });
  });

export type TLayoutBar = z.infer<typeof barSchema>;
export type TLayoutItem = TLayoutBar["items"][number];

export function barSize({ side, size }: TLayoutBar) {
  return size ?? BAR_SIZES[side].usual;
}

function sumOfSizes(bars: TLayoutBar[], sides: TLayoutSide[]) {
  return bars.filter(({ side }) => sides.includes(side)).reduce((sum, bar) => sum + barSize(bar), 0);
}

export const layoutSchema = z
  .array(barSchema)
  .max(LAYOUT_BARS_MAX)
  .refine((bars) => bars.some(({ items }) => items.includes("menu")), 'Put "menu" in one of the bars')
  .refine(
    (bars) => sumOfSizes(bars, ["left", "right"]) <= LAYOUT_WIDTH_MAX,
    `Keep the left and right bars under ${LAYOUT_WIDTH_MAX} pixels together`,
  )
  .refine(
    (bars) => sumOfSizes(bars, ["top", "bottom"]) <= LAYOUT_HEIGHT_MAX,
    `Keep the top and bottom bars under ${LAYOUT_HEIGHT_MAX} pixels together`,
  );

export const floatingSchema = z
  .array(
    z.strictObject({
      mod: uiCommandIdSchema,
      corner: z.enum(FLOATING_CORNERS),
      width: z.int().min(80).max(480).default(280),
      height: z.int().min(60).max(480).default(200),
    }),
  )
  .max(4);
