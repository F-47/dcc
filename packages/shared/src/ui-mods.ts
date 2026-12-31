import { z } from "zod";
import { UI_COMMAND_ICONS, uiCommandIdSchema } from "./ui-commands.js";
import { HOME_PAGES } from "./ui-config.js";

export const MOD_DATA = [
  "projects",
  "recent-projects",
  "dev-servers",
  "stats",
  "git-status",
  "git-commits",
  "todos",
  "docker",
] as const;

export type TModData = (typeof MOD_DATA)[number];

export const MOD_PLACES = ["page", "dashboard", "project-page", "project", "sidebar", "status-bar", "layout"] as const;

export type TModPlace = (typeof MOD_PLACES)[number];

export const modIdSchema = uiCommandIdSchema;

// Settings stays DevEye's own, because that's where mods are deleted.
const replaceablePageSchema = z.enum(HOME_PAGES).exclude(["settings"]);

export const REPLACEABLE_PAGES = replaceablePageSchema.options;

export const uiModSchema = z
  .strictObject({
    title: z.string().trim().min(1).max(24),
    icon: z.enum(UI_COMMAND_ICONS).default("zap"),
    place: z.enum(MOD_PLACES).default("page"),
    replaces: replaceablePageSchema.optional(),
    height: z.int().min(40).max(900).default(320),
    width: z.int().min(40).max(400).default(160),
    reads: z.array(z.enum(MOD_DATA)).default([]),
  })
  .refine(({ place, replaces }) => !replaces || place === "page", {
    path: ["replaces"],
    message: 'Only works with "place": "page"',
  });

export type TUiMod = z.infer<typeof uiModSchema> & { id: string; version: string };
