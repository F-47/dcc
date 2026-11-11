import { z } from "zod";
import { textField } from "./fields.js";
import { paginationQuerySchema } from "./pagination.js";

export const createProjectPayloadSchema = z.strictObject({
  name: textField("Project name", 100),
  path: textField("Path", 500, 1),
});

export const updateProjectPayloadSchema = z.strictObject(createProjectPayloadSchema.shape).partial();

export type TProject = z.infer<typeof createProjectPayloadSchema>;

export type TGetProject = TProject & {
  id: number;
  lastOpenedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type TCreateProjectPayload = TProject;
export type TUpdateProjectPayload = z.infer<typeof updateProjectPayloadSchema>;
