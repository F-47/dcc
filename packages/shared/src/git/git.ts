import { z } from "zod";
import { paginationQuerySchema, type TPaginatedResponse } from "../pagination.js";
import type { TGitAccountKey } from "./git-accounts.js";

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
  urlHost: string;
  auth: "account" | "ssh-key" | "url" | "insecure" | "default";
};

type TRemoteAddress = Pick<TRepositoryRemote, "protocol" | "host" | "urlHost">;
type TAccountHost = Pick<TGitAccountKey, "host">;

// SSH URLs carry no port, so an account on `host:port` is reached over SSH at the bare host.
export function toSshHost({ host }: TAccountHost) {
  return host.replace(/:\d+$/, "");
}

// An SSH alias keeps the key the user gave it, so only the bare host counts as the account's.
export function isSshRemoteOf(
  { protocol, urlHost }: Pick<TRemoteAddress, "protocol" | "urlHost">,
  account: TAccountHost,
) {
  return protocol === "ssh" && urlHost === toSshHost(account);
}

export function isRemoteOfAccount(remote: TRemoteAddress, account: TAccountHost) {
  return remote.host === account.host || isSshRemoteOf(remote, account);
}

export function canSwitchRemote(
  remote: TRemoteAddress,
  account: TAccountHost,
  protocol: TSwitchRemoteProtocolPayload["protocol"],
) {
  return protocol === "ssh"
    ? remote.protocol === "https" && remote.host === account.host
    : isSshRemoteOf(remote, account);
}

export type TRepositoryAccount = {
  account: TGitAccountKey | null;
  state: "none" | "active" | "changed" | "signed-out";
  name: string | null;
  email: string | null;
  isLocal: boolean;
  hasCustomConfig: boolean;
  hasCustomLogin: boolean;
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
