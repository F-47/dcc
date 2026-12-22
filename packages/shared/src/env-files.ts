import { z } from "zod";
import { textField } from "./fields.js";

export const ENV_VALUE_MAX_LENGTH = 10_000;

const envFilePath = textField("Path", 500, 1);
const envKey = z
  .string()
  .trim()
  .regex(/^[A-Za-z_][A-Za-z0-9_.-]*$/, "Use letters, digits, _ . or -, and don't start with a digit")
  .max(200, "Key cannot exceed 200 characters");

export const envFileQuerySchema = z.strictObject({
  path: envFilePath,
});

export const envValueQuerySchema = envFileQuerySchema.extend({
  key: envKey,
});

export const setEnvValuePayloadSchema = z.strictObject({
  path: envFilePath,
  key: envKey,
  value: z.string().max(ENV_VALUE_MAX_LENGTH, `Value cannot exceed ${ENV_VALUE_MAX_LENGTH} characters`),
});

export type TEnvFileQuery = z.infer<typeof envFileQuerySchema>;
export type TEnvValueQuery = z.infer<typeof envValueQuerySchema>;
export type TSetEnvValuePayload = z.infer<typeof setEnvValuePayloadSchema>;

export type TEnvKey = {
  key: string;
  isEmpty: boolean;
};

export type TEnvFile = {
  path: string;
  examplePath: string | null;
  keys: TEnvKey[];
  missingKeys: string[];
};

export type TEnvFileText = {
  text: string;
};

export type TEnvValue = {
  value: string;
};
