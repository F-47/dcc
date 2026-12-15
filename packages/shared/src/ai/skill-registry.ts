import { z } from "zod";

export const skillSearchQuerySchema = z.object({
  q: z.string().trim().min(2).max(100),
});

export type TSkillSearchQuery = z.infer<typeof skillSearchQuerySchema>;

export type TRegistrySource = {
  id: string;
  source: string;
  skillId: string;
  installs: number;
  url: string;
};

export type TRegistrySkill = {
  name: string;
  sources: TRegistrySource[];
};

export const skillSourceSchema = z
  .string()
  .regex(/^[A-Za-z0-9][\w.-]*(\/[\w.-]+)*$/, "Invalid skill source")
  .refine((source) => !source.split("/").some((part) => /^\.+$/.test(part)), "Invalid skill source");

export const registryRepoQuerySchema = z.object({ repo: skillSourceSchema });

export type TRegistryRepoQuery = z.infer<typeof registryRepoQuerySchema>;

export type TRegistryRepo = {
  repo: string;
  skills: string[] | null;
};

export const skillInstallSchema = z.object({
  source: skillSourceSchema,
  skill: z.string().regex(/^[A-Za-z0-9][\w.:-]*$/, "Invalid skill name"),
});

export type TSkillInstall = z.infer<typeof skillInstallSchema>;

export type TSkillInstallResult = {
  name: string;
  path: string;
  securityWarning: string | null;
};
