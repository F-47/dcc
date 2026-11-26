import type { TGitAccount, TGitSshKey, TSshKeyCheck } from "@dcc/shared";

export const KEY_STATES: Record<TGitSshKey["state"], string> = {
  ready: "Ready to use",
  passphrase: "Protected by a passphrase. Add it to your SSH agent to use it.",
  unprotected: "Other users of this computer can read this key, so SSH refuses it.",
  missing: "The key file is missing.",
  invalid: "The two key files don't belong together or can't be read.",
};

// Where a site lets the user add a public key.
export function findSshSettingsUrl({ host, sources }: TGitAccount) {
  if (host === "github.com" || sources.includes("GitHub CLI")) return `https://${host}/settings/ssh/new`;

  if (host.startsWith("gitlab.") || sources.includes("GitLab CLI")) return `https://${host}/-/user_settings/ssh_keys`;

  return `https://${host}`;
}

export function describeCheck({ state, username }: TSshKeyCheck, account: TGitAccount) {
  const { host } = account;

  switch (state) {
    case "connected":
      return username ? `Connected as ${username}.` : `Connected. ${host} doesn't say as which account.`;
    case "other-account":
      return `This key signs in as ${username}, not as ${account.username}. Remove it from ${username} on ${host} first.`;
    case "rejected":
      return `${host} doesn't accept this key yet. Add the public key there, then test again.`;
    case "unknown-host":
      return `This is the first SSH connection to ${host}. Compare this fingerprint with the one it publishes:`;
    case "changed-host":
      return `${host} shows another identity than before, so DCC didn't connect. Ask who runs it before you continue.`;
    case "unreachable":
      return `Couldn't reach ${host} over SSH.`;
  }
}
