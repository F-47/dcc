import { z } from "zod";
import type { TGitAccountKey } from "./git-accounts.js";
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

export type TRepositoryRemote = {
  name: string;
  protocol: "http" | "https" | "ssh";
  host: string;
  // The host in the URL, which for SSH may be an alias of `host`.
  urlHost: string;
  // How Git authenticates: the selected account, an SSH key, the remote URL itself, or the default of this device.
  // "insecure" is plain HTTP, which no login is configured for.
  auth: "account" | "ssh-key" | "url" | "insecure" | "default";
};

export type TRepositoryAccount = {
  account: TGitAccountKey | null;
  // "changed" means the config of the repository no longer matches the selected account.
  state: "none" | "active" | "changed" | "signed-out";
  name: string | null;
  email: string | null;
  isLocal: boolean;
  hasCustomConfig: boolean;
  // Credential settings are in the project, so the login for the whole machine may not be used.
  hasCustomLogin: boolean;
  // The project had settings of its own before an account was selected, which a reset puts back.
  hasPreviousConfig: boolean;
  remotes: TRepositoryRemote[];
};

export type TGitConnectionCheck = {
  isConnected: boolean;
  remote: string;
  message: string | null;
};

export const switchRemoteProtocolSchema = z.strictObject({
  remote: z.string().trim().min(1),
  protocol: z.enum(["https", "ssh"]),
});

export type TSwitchRemoteProtocolPayload = z.infer<typeof switchRemoteProtocolSchema>;
