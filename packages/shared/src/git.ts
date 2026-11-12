import { z } from "zod";
import { paginationQuerySchema, type TPaginatedResponse } from "./pagination.js";

export type TGitFile = {
  status: string;
  path: string;
  originalPath?: string;
};

export type TGitOverview = {
  status: TGitStatus;
  recentCommits: TPaginatedResponse<TGitCommit>;
};

export type TGitStatus = {
  isGitRepository: boolean;
  branch: string | null;
  isDetached: boolean;
  isClean: boolean | null;
  ahead: number;
  behind: number;
  files: TGitFile[];
};
export type TGitBranch = {
  name: string;
  type: "LOCAL" | "REMOTE";
  isCurrent: boolean;
};

export type TGitCommit = {
  hash: string;
  shortHash: string;
  message: string;
  author: string;
  authorEmail: string;
  date: string;
};

export const gitCommitsQuerySchema = paginationQuerySchema.extend({
  branch: z.string().trim().min(1).optional(),
});

export type TGitCommitsQuery = z.infer<typeof gitCommitsQuerySchema>;
