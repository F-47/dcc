import { z } from "zod";
import { aiChoiceSchema } from "./ai/defaults.js";
import { uiCommandIdSchema, uiCommandsSchema } from "./ui-commands.js";
import type { TUiMod } from "./ui-mods.js";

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

export const HOME_PAGES = [
  "dashboard",
  "projects",
  "stats",
  "dev-servers",
  "ssh",
  "aliases",
  "workflows",
  "ai",
  "git-accounts",
  "settings",
] as const;

export const PROJECT_PAGES = [
  "overview",
  "summary",
  "code",
  "git",
  "todos",
  "ai",
  "dev-servers",
  "tests",
  "environment",
] as const;

export const NAVIGATION_STYLES = ["sidebar", "icons", "top", "menu"] as const;

export const UI_FONTS = ["sans", "serif", "mono"] as const;

export const STATUS_BAR_ITEMS = ["agent", "git-account", "commands", "editor", "theme"] as const;

// Ctrl with a letter stays with the programs in the terminal, and Ctrl+Shift+C and V copy and paste there.
const SHORTCUT_KEYS = /^(Ctrl\+\d|Ctrl\+Shift\+[ABD-UW-Z\d]|Alt\+[A-Z\d]|F([1-46-9]|10))$/;

export const SHORTCUT_ACTIONS = [
  "terminal",
  "next-waiting",
  ...HOME_PAGES.map((page) => `home:${page}` as const),
  ...PROJECT_PAGES.map((page) => `project:${page}` as const),
] as const;

const shortcutsSchema = z.record(
  z.string().regex(SHORTCUT_KEYS, "Use keys like Ctrl+1, Ctrl+Shift+T, Alt+G or F2"),
  z.union([z.enum(SHORTCUT_ACTIONS), z.templateLiteral(["command:", uiCommandIdSchema])]),
);

export type TShortcutAction = z.infer<typeof shortcutsSchema>[string];

export type THomePage = (typeof HOME_PAGES)[number];
export type TProjectPage = (typeof PROJECT_PAGES)[number];
export type TNavigationStyle = (typeof NAVIGATION_STYLES)[number];
export type TUiFont = (typeof UI_FONTS)[number];
export type TStatusBarItem = (typeof STATUS_BAR_ITEMS)[number];

// These values end up in a stylesheet, so only plain colors may pass.
const COLOR_PATTERN = /^(#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})|(rgb|rgba|hsl|hsla|oklch|oklab)\([\d\s.,%/+-]+\))$/i;

const colorSchema = z.string().max(80).regex(COLOR_PATTERN, "Use a color like #6db8ff or oklch(0.763 0.127 249)");

const colorsSchema = z.partialRecord(z.enum(UI_COLORS), colorSchema);

const glassSchema = z.array(colorSchema).min(2).max(4);

const statusBarSideSchema = z.array(z.enum(STATUS_BAR_ITEMS)).max(STATUS_BAR_ITEMS.length);

export const uiConfigSchema = z.strictObject({
  $schema: z.string().optional(),
  colors: z.strictObject({ light: colorsSchema.optional(), dark: colorsSchema.optional() }).optional(),
  radius: z.number().min(0).max(1.5).optional(),
  font: z.enum(UI_FONTS).optional(),
  glass: z.strictObject({ light: glassSchema.optional(), dark: glassSchema.optional() }).optional(),
  navigation: z.enum(NAVIGATION_STYLES).optional(),
  sidebar: z
    .strictObject({
      order: z.array(z.enum(HOME_PAGES)).optional(),
      hidden: z.array(z.enum(HOME_PAGES).exclude(["settings"])).optional(),
    })
    .optional(),
  projectSidebar: z
    .strictObject({
      order: z.array(z.enum(PROJECT_PAGES)).optional(),
      hidden: z.array(z.enum(PROJECT_PAGES)).optional(),
    })
    .optional(),
  statusBar: z.strictObject({ left: statusBarSideSchema.optional(), right: statusBarSideSchema.optional() }).optional(),
  commands: uiCommandsSchema.optional(),
  shortcuts: shortcutsSchema.optional(),
});

export type TUiConfig = z.infer<typeof uiConfigSchema>;

export const changeUiWithAiSchema = aiChoiceSchema.extend({
  request: z.string().trim().max(2000, "Keep it under 2000 characters"),
});

export type TChangeUiWithAi = z.infer<typeof changeUiWithAiSchema>;

export const PREVIOUS_LOOK = "Previous look";

export const lookNameSchema = z
  .string()
  .trim()
  .min(1, "Give the look a name")
  .max(40, "Keep it under 40 characters")
  .regex(/^[\p{L}\p{N}]([\p{L}\p{N} _-]*[\p{L}\p{N}])?$/u, "Use letters, numbers, spaces and dashes")
  .refine((name) => !/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(name), "Windows doesn't allow this name");

export const saveLookSchema = z.strictObject({ name: lookNameSchema });

export const applyLookSchema = z.strictObject({ name: lookNameSchema.nullable() });

export type TSaveLook = z.infer<typeof saveLookSchema>;
export type TApplyLook = z.infer<typeof applyLookSchema>;

export type TUiLook = { name: string; color: string | null; isActive: boolean };

export type TUiConfigState = {
  config: TUiConfig;
  css: string;
  error: string | null;
  folder: string;
  looks: TUiLook[];
  mods: TUiMod[];
};
