import { z } from "zod";
import { UI_COMMAND_ICONS, uiCommandIdSchema } from "./ui-commands.js";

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

export const MOD_PLACES = ["page", "dashboard"] as const;

export const modIdSchema = uiCommandIdSchema;

export const uiModSchema = z.strictObject({
  title: z.string().trim().min(1).max(24),
  icon: z.enum(UI_COMMAND_ICONS).default("zap"),
  place: z.enum(MOD_PLACES).default("page"),
  height: z.int().min(80).max(900).default(320),
  reads: z.array(z.enum(MOD_DATA)).default([]),
});

export type TUiMod = z.infer<typeof uiModSchema> & { id: string; version: string };
