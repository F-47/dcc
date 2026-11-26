import { z } from "zod";
import { gitAccountKeySchema } from "./git-accounts.js";

export const chooseSshKeySchema = gitAccountKeySchema.extend({
  path: z.string().min(1, "Choose a key").max(500),
});

export type TChooseSshKeyPayload = z.infer<typeof chooseSshKeySchema>;

// The private key stays in its file. Only its path and the public half ever leave the agent.
export type TSshKeyFile = {
  path: string;
  publicKey: string;
  fingerprint: string;
};

export type TGitSshKey = {
  path: string;
  // "passphrase" needs an SSH agent, "unprotected" can be read by other users of the computer.
  state: "ready" | "passphrase" | "unprotected" | "missing" | "invalid";
  publicKey: string | null;
  fingerprint: string | null;
};
