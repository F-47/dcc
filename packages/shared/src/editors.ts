import { z } from "zod";

export const EDITOR_IDS = [
  "vscode",
  "vscode-insiders",
  "cursor",
  "windsurf",
  "zed",
  "sublime",
  "webstorm",
  "idea",
  "pycharm",
  "rider",
  "phpstorm",
  "goland",
  "clion",
  "rubymine",
] as const;

export const editorIdSchema = z.enum(EDITOR_IDS);

export type TEditorId = z.infer<typeof editorIdSchema>;

export type TEditor = {
  id: TEditorId;
  name: string;
};

export type TProjectEditors = {
  editors: TEditor[];
  suggested: TEditorId | null;
  terminal: boolean;
};

// Null leaves the choice to DevEye, which goes by the settings folder a project has.
export type TEditorSettings = {
  editors: TEditor[];
  default: TEditorId | null;
};

export const setDefaultEditorSchema = z.strictObject({ editor: editorIdSchema.nullable() });

export type TSetDefaultEditorPayload = z.infer<typeof setDefaultEditorSchema>;

export const openInEditorSchema = z.strictObject({
  editor: editorIdSchema,
});

export type TOpenInEditorPayload = z.infer<typeof openInEditorSchema>;

export const openFileInEditorSchema = z.strictObject({
  path: z.string().trim().min(1).max(4096),
});

export type TOpenFileInEditorPayload = z.infer<typeof openFileInEditorSchema>;

export type TProjectWebLinks = {
  siteName: string;
  repository: string;
  branch: string | null;
  mergeRequest: { label: string; url: string } | null;
};
