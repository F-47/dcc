import { z } from "zod";

export const FILE_CONTENT_MAX_BYTES = 1024 * 1024;

export const folderQuerySchema = z.object({
  dir: z.string().max(4096).default(""),
});

export const fileQuerySchema = z.object({
  path: z.string().min(1).max(4096),
});

export type TFolderQuery = z.infer<typeof folderQuerySchema>;
export type TFileQuery = z.infer<typeof fileQuerySchema>;

export type TFileEntry = {
  name: string;
  path: string;
  type: "file" | "directory";
};

export type TFilePaths = {
  paths: string[];
  truncated: boolean;
};

export type TFileContent =
  | { path: string; size: number; kind: "text"; text: string }
  | { path: string; size: number; kind: "binary" }
  | { path: string; size: number; kind: "too-large" };
