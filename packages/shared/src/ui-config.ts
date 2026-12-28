import { z } from "zod";

export const UI_CONFIG_EVENT = "ui-config:state";

export const UI_COLORS = [
  "background",
  "foreground",
  "card",
  "card-foreground",
  "popover",
  "popover-foreground",
  "primary",
  "primary-foreground",
  "secondary",
  "secondary-foreground",
  "muted",
  "muted-foreground",
  "accent",
  "accent-foreground",
  "destructive",
  "success",
  "warning",
  "border",
  "input",
  "ring",
  "sidebar",
  "sidebar-accent",
  "sidebar-accent-foreground",
] as const;

// These values end up in a stylesheet, so only plain colors may pass.
const COLOR_PATTERN = /^(#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})|(rgb|rgba|hsl|hsla|oklch|oklab)\([\d\s.,%/+-]+\))$/i;

const colorsSchema = z.partialRecord(
  z.enum(UI_COLORS),
  z.string().max(80).regex(COLOR_PATTERN, "Use a color like #7c3aed or oklch(0.62 0.21 293)"),
);

export const uiConfigSchema = z.strictObject({
  $schema: z.string().optional(),
  colors: z.strictObject({ light: colorsSchema.optional(), dark: colorsSchema.optional() }).optional(),
  radius: z.number().min(0).max(1.5).optional(),
});

export type TUiConfig = z.infer<typeof uiConfigSchema>;

export type TUiConfigState = { config: TUiConfig; error: string | null; folder: string };
