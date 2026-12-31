import { z } from "zod";
import { gitAccountKeySchema, type TGitAccountKey } from "./git-accounts.js";

export const chooseSshKeySchema = gitAccountKeySchema.extend({
  path: z.string().min(1, "Choose a key").max(500),
});

export type TChooseSshKeyPayload = z.infer<typeof chooseSshKeySchema>;

// The private key stays in its file. Only its path and the public half ever leave the agent.
export type TSshKeyFile = {
  path: string;
  publicKey: string;
  fingerprint: string;
  isGenerated: boolean;
  usedBy: TGitAccountKey[];
};

// People paste the address of the site or of a repository, so only its host is kept.
export const gitSiteSchema = z
  .string()
  .trim()
  .max(500)
  .transform((value) =>
    value
      .replace(/^[a-z+]+:\/\//i, "")
      .replace(/^[^@/]*@/, "")
      .replace(/[/?#].*$/, "")
      .replace(/:(?!\d+$).*$/, ""),
  )
  .pipe(gitAccountKeySchema.shape.host);

// Without a host, the key is tried on every site DevEye knows.
export const discoverSshSchema = z.strictObject({
  path: chooseSshKeySchema.shape.path,
  host: gitSiteSchema.optional(),
});

export type TDiscoverSsh = z.infer<typeof discoverSshSchema>;

export const deleteSshKeyQuerySchema = z.strictObject({
  path: z.string().min(1).max(500),
});

export type TDeleteSshKeyQuery = z.infer<typeof deleteSshKeyQuerySchema>;

export type TGitSshKey = {
  path: string;
  isGenerated: boolean;
  // "passphrase" needs an SSH agent, "unprotected" can be read by other users of the computer.
  state: "ready" | "passphrase" | "unprotected" | "missing" | "invalid";
  publicKey: string | null;
  fingerprint: string | null;
};

export const trustSshHostSchema = gitAccountKeySchema.extend({
  hostFingerprint: z.string().regex(/^SHA256:[A-Za-z0-9+/]{43}$/, "Invalid fingerprint"),
});

export type TTrustSshHostPayload = z.infer<typeof trustSshHostSchema>;

export type TSshKeyCheck = {
  // "connected" has no username when the site does not say who signed in.
  state: "connected" | "other-account" | "rejected" | "unknown-host" | "changed-host" | "unreachable";
  username: string | null;
  // Of an unknown host, for the user to compare with what the site publishes.
  hostFingerprint: string | null;
  // A changed host that DevEye trusted before, so DevEye can forget it.
  canForgetHost: boolean;
};

// An account that a site named when a key of the user signed in.
export type TSshAccount = TGitAccountKey & {
  // DevEye already lists it, with or without a key.
  isAdded: boolean;
  keys: { path: string; isUsed: boolean }[];
};

// Why a key led to no account. "hardware" needs a touch, "repository" is a deploy key and
// "unnamed" was accepted by a site that does not say who signed in.
export type TSshKeyWithoutAccount = {
  path: string;
  reason: "passphrase" | "unprotected" | "invalid" | "hardware" | "repository" | "unnamed" | "unknown";
  host: string | null;
};

export type TSshDiscovery = {
  hosts: string[];
  accounts: TSshAccount[];
  otherKeys: TSshKeyWithoutAccount[];
  failedHosts: { host: string; state: "unknown-host" | "changed-host" | "unreachable" }[];
};

export type TSshKeyUsage = {
  // Projects that sign in with the key, not only those that selected the account.
  projects: string[];
};
