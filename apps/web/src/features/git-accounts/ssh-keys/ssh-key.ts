import type {
  TGitAccount,
  TGitAccountKey,
  TGitSshKey,
  TSshDiscovery,
  TSshKeyCheck,
  TSshKeyWithoutAccount,
} from "@deveye/shared";

export const KEY_STATES: Record<TGitSshKey["state"], string> = {
  ready: "Ready to use",
  passphrase: "Protected by a passphrase. Add it to your SSH agent to use it.",
  unprotected: "Other users of this computer can read this key, so SSH refuses it.",
  missing: "The key file is missing.",
  invalid: "The two key files don't belong together or can't be read.",
};

export function describeUsers(accounts: TGitAccountKey[]) {
  return accounts.map(({ host, username }) => `${username} on ${host}`).join(" and ");
}

export function fileNameOf(path: string) {
  return path.split(/[\\/]/).at(-1);
}

// Where a site lets the user add a public key.
export function findSshSettingsUrl({ host, sources }: TGitAccount) {
  if (host === "github.com" || sources.includes("GitHub CLI")) return `https://${host}/settings/ssh/new`;

  if (host.startsWith("gitlab.") || sources.includes("GitLab CLI")) return `https://${host}/-/user_settings/ssh_keys`;

  return `https://${host}`;
}

export function describeCheck({ state, username, canForgetHost }: TSshKeyCheck, account: TGitAccount) {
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
      return canForgetHost
        ? `${host} shows another identity than the one you trusted, so DevEye didn't connect. Someone may be posing as it. Continue only if whoever runs it confirms that it was replaced.`
        : `${host} shows an unexpected identity, so DevEye didn't connect. Someone may be posing as it.`;
    case "unreachable":
      return `Couldn't reach ${host} over SSH.`;
  }
}

export function describeKeyWithoutAccount({ path, reason, host }: TSshKeyWithoutAccount, triedHosts: string[]) {
  switch (reason) {
    case "passphrase":
      return `Needs its passphrase. Run "ssh-add ${path}" in a terminal, then try again.`;
    case "unprotected":
    case "invalid":
      return KEY_STATES[reason];
    case "hardware":
      return "Needs a touch on your security key, so DevEye can't try it. Add its account yourself.";
    case "repository":
      return `A deploy key of one repository on ${host}, not of an account.`;
    case "unnamed":
      return `${host} accepts this key but doesn't say whose it is. Add its account yourself.`;
    case "unknown":
      return triedHosts.length === 1
        ? `${triedHosts[0]} doesn't accept this key. Choose another site, or add the key to your account there first.`
        : `None of these sites accepts this key: ${triedHosts.join(", ")}. Choose "Another site" if it belongs somewhere else.`;
  }
}

export function describeFailedHost({ host, state }: TSshDiscovery["failedHosts"][number]) {
  switch (state) {
    case "unknown-host":
      return `You haven't connected to ${host} over SSH yet. Run "ssh -T git@${host}" in a terminal, compare its fingerprint with the one it publishes, then try again.`;
    case "changed-host":
      return `${host} shows an unexpected identity, so DevEye didn't connect. Someone may be posing as it.`;
    case "unreachable":
      return `Couldn't reach ${host} over SSH.`;
  }
}
