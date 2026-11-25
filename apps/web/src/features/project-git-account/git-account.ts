import type { TGitAccount, TGitAccountKey, TRepositoryAccount, TRepositoryRemote } from "@dcc/shared";

export function findUsableAccounts(accounts: TGitAccount[], remotes: TRepositoryRemote[]) {
  return accounts.filter(
    (account) =>
      account.sources.length > 0 && (remotes.length === 0 || remotes.some((remote) => remote.host === account.host)),
  );
}

// Without its own settings a project uses the device's defaults, which can already be an account.
// The commit details say nothing about who pushes, so it must be the only account on that site.
export function findDefaultAccount(accounts: TGitAccount[], repository: TRepositoryAccount) {
  const { account: selected, name, email, isLocal, hasCustomConfig, remotes } = repository;
  const hasLoginInUrl = remotes.some((remote) => remote.auth === "url");

  if (selected || isLocal || hasCustomConfig || hasLoginInUrl || remotes.length === 0) return null;

  const [account, ...others] = findUsableAccounts(accounts, remotes);
  const isMatch = account && account.name === name && account.email === email?.toLowerCase();

  return isMatch && others.length === 0 ? account : null;
}

export function describeRepository({ account, state, hasCustomConfig, remotes }: TRepositoryAccount) {
  const notes: string[] = [];

  if (state === "changed") {
    notes.push("This project's Git settings no longer match this account. Select it again to apply them.");
  }

  if (state === "signed-out") {
    notes.push("This account is signed out on this device. Sign in again to push and pull.");
  }

  if (hasCustomConfig) notes.push("This project has its own Git settings.");

  for (const remote of remotes) {
    const note = describeRemote(remote, account);

    if (note && !notes.includes(note)) notes.push(note);
  }

  return notes;
}

function describeRemote({ name, host, auth }: TRepositoryRemote, account: TGitAccountKey | null) {
  if (auth === "ssh-key") return `${name} uses SSH, so your SSH key decides who pushes, not the selected account.`;
  if (auth === "url") return `The URL of ${name} contains its own login, which Git uses instead of an account.`;
  if (auth === "insecure") return `${name} uses plain http, so DCC doesn't send a login over it. Use https instead.`;
  if (account && auth === "default") return `${name} is on ${host}, so ${account.username} isn't used for it.`;

  return null;
}
