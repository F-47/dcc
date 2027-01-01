import { z } from "zod";
import type { TPackageManager } from "./dev-servers.js";
import { textField } from "./fields.js";
import type { TGitAccountKey } from "./git/git-accounts.js";
import { paginationQuerySchema } from "./pagination.js";

const groupField = z.string().trim().max(40, "Group cannot exceed 40 characters");

export const createProjectPayloadSchema = z.strictObject({
  name: textField("Project name", 100),
  path: textField("Path", 500, 1),
  group: groupField.nullish(),
});

export const updateProjectPayloadSchema = z.strictObject(createProjectPayloadSchema.shape).partial();

export type TProject = z.infer<typeof createProjectPayloadSchema>;

export type TProjectMetadata = {
  id: number;
  projectId: number;
  packageManager: string | null;
  framework: string | null;
  language: string | null;
  buildTool: string | null;
  isMonorepo: boolean;
  lastScannedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type TProjectPackage = {
  id: number;
  projectId: number;
  path: string;
  name: string | null;
  language: string | null;
  framework: string | null;
  buildTool: string | null;
  packageManager: string | null;
  createdAt: string;
  updatedAt: string;
};

export type TProjectAppChoice = {
  path: string;
  label: string | null;
  isAdded: boolean;
  isHidden: boolean;
};

export const addProjectAppPayloadSchema = z.strictObject({
  folder: textField("Folder", 1000, 1),
});

export const updateProjectAppPayloadSchema = z.strictObject({
  path: textField("Path", 1000, 1),
  label: z.string().trim().max(60, "Name cannot exceed 60 characters").optional(),
  isHidden: z.boolean().optional(),
});

export type TAddProjectAppPayload = z.infer<typeof addProjectAppPayloadSchema>;
export type TUpdateProjectAppPayload = z.infer<typeof updateProjectAppPayloadSchema>;

export const projectsQuerySchema = paginationQuerySchema.extend({
  group: groupField.min(1).optional(),
});

export type TProjectsQuery = z.input<typeof projectsQuerySchema>;
export type TParsedProjectsQuery = z.output<typeof projectsQuerySchema>;

export type TProjectGroup = {
  name: string;
  count: number;
};

export type TGetProject = TProject & {
  id: number;
  group: string | null;
  lastOpenedAt: string | null;
  createdAt: string;
  updatedAt: string;
  metadata: TProjectMetadata | null;
  packages: TProjectPackage[];
  appChoices: TProjectAppChoice[];
  gitAccount: TGitAccountKey | null;
  folderMissing: boolean;
};

export type TCreateProjectPayload = TProject;
export type TUpdateProjectPayload = z.infer<typeof updateProjectPayloadSchema>;

export type TProjectWorkspace = {
  name: string;
  path: string;
  packageManager: TPackageManager | null;
  scripts: {
    name: string;
    command: string;
  }[];
};

export type TProjectScripts = {
  workspaces: TProjectWorkspace[];
};
