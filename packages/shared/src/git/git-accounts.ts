import { z } from "zod";

// Both values end up in a Git credential helper, so only characters that are inert in a shell are allowed.
export const gitAccountKeySchema = z.strictObject({
  host: z
    .string()
    .trim()
    .toLowerCase()
    .max(255)
    .regex(/^[a-z0-9][a-z0-9.-]*(:\d+)?$/, "Invalid host"),
  username: z
    .string()
    .trim()
    .max(100)
    .regex(/^[A-Za-z0-9_][A-Za-z0-9_.@+-]*$/, "Invalid username"),
});

export type TGitAccountKey = z.infer<typeof gitAccountKeySchema>;

export const gitCommitIdentitySchema = z.strictObject({
  name: z
    .string()
    .trim()
    .min(1, "Name is required")
    .max(100, "Name cannot exceed 100 characters")
    .regex(/^[^<>\p{Cc}]*$/u, "Name cannot contain <, > or control characters"),
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email").max(254, "Email is too long")),
});

export type TGitCommitIdentity = z.infer<typeof gitCommitIdentitySchema>;

export const setGitAccountIdentitySchema = gitAccountKeySchema.extend(gitCommitIdentitySchema.shape);

export type TSetGitAccountIdentityPayload = z.infer<typeof setGitAccountIdentitySchema>;

// People paste the address of the site, so only its host is kept.
export const manualGitAccountSchema = setGitAccountIdentitySchema.extend({
  host: z
    .string()
    .trim()
    .transform((value) => value.replace(/^https?:\/\//i, "").replace(/\/.*$/, ""))
    .pipe(gitAccountKeySchema.shape.host),
});

export type TManualGitAccountPayload = z.infer<typeof manualGitAccountSchema>;

const gitLoginSourceSchema = z.enum([
  "GitHub CLI",
  "GitLab CLI",
  "Git Credential Manager",
  "Windows Credential Manager",
]);

export type TGitLoginSource = z.infer<typeof gitLoginSourceSchema>;

// Added by the user because no login was detected. Git asks its own helper, so DevEye cannot know if it is signed in.
export const MANUAL_GIT_SOURCE = "Git credential helper";

// Its token only works inside the IDE, so Git asks its own helper here too.
export const JETBRAINS_GIT_SOURCE = "JetBrains IDE";

// Git's own "store" helper keeps its logins in this file.
export const CREDENTIALS_FILE_SOURCE = "Git credentials file";

const OUTSIDE_SOURCES = [MANUAL_GIT_SOURCE, JETBRAINS_GIT_SOURCE, CREDENTIALS_FILE_SOURCE] as const;

type TOutsideGitSource = (typeof OUTSIDE_SOURCES)[number];

export type TGitAccountSource = TGitLoginSource | TOutsideGitSource;

// DevEye can't sign these out or fetch their login, so Git asks its own helper.
export function isOutsideGitSource(source: TGitAccountSource): source is TOutsideGitSource {
  return OUTSIDE_SOURCES.some((outside) => outside === source);
}

export const removeGitLoginQuerySchema = gitAccountKeySchema.extend({ source: gitLoginSourceSchema });

export type TRemoveGitLoginQuery = z.infer<typeof removeGitLoginQuerySchema>;

export const selectGitAccountSchema = gitAccountKeySchema.extend({
  replaceExisting: z.boolean(),
});

export type TSelectGitAccountPayload = z.infer<typeof selectGitAccountSchema>;

// `sources` is empty when DevEye knows the account but it is no longer signed in on this device.
export type TGitAccount = TGitAccountKey & {
  name: string | null;
  email: string | null;
  sources: TGitAccountSource[];
  hasSshKey: boolean;
};

export type TGitGlobalIdentity = {
  name: string | null;
  email: string | null;
};

// `pushers` holds the accounts that projects without a login of their own push as, as far as DevEye can tell.
export type TGitGlobalDefault = TGitGlobalIdentity & {
  pushers: TGitAccountKey[];
};

// A fallback is not tied to the account in any way, so it is offered only when nothing else is found.
export type TGitIdentityOption = TGitCommitIdentity & {
  source: string;
  isFallback?: boolean;
};
