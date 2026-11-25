import type {
  TGitAccount,
  TGitAccountKey,
  TGitGlobalDefault,
  TRepositoryAccount,
  TRepositoryRemote,
} from "@dcc/shared";
import { isGlobalDefault } from "../git-accounts/account-status";

export function findUsableAccounts(accounts: TGitAccount[], remotes: TRepositoryRemote[]) {
  return accounts.filter(
    (account) =>
      account.sources.length > 0 && (remotes.length === 0 || remotes.some((remote) => remote.host === account.host)),
  );
}

// The account a project acts as on the global default, so selecting it would change nothing.
export function findGlobalAccount(
  accounts: TGitAccount[],
  repository: TRepositoryAccount,
  globalDefault: TGitGlobalDefault | undefined,
) {
  return findOnly(
    findUsableAccounts(accounts, repository.remotes).filter(
      (account) =>
        isGlobalDefault(account, globalDefault) && pushesWithoutSelecting(account, repository, globalDefault),
    ),
  );
}

// The account whose commit identity the project has in its own Git config.
export function findMatchingAccount(accounts: TGitAccount[], repository: TRepositoryAccount) {
  const { account: selected, isLocal, name, email, remotes } = repository;

  if (selected || !isLocal) return null;

  return findOnly(
    findUsableAccounts(accounts, remotes).filter(
      (account) => account.name === name && account.email === email?.toLowerCase(),
    ),
  );
}

// SSH keys and logins in the URL push without an account. Otherwise the login for the whole machine
// decides, unless the project has credential settings of its own.
export function pushesWithoutSelecting(
  account: TGitAccount,
  { remotes, hasCustomLogin }: TRepositoryAccount,
  globalDefault: TGitGlobalDefault | undefined,
) {
  const needsLogin = remotes.some(({ auth }) => auth === "account" || auth === "default");
  const isMachineLogin = globalDefault?.pushers.some((key) => isSameAccount(account, key)) ?? false;

  return !needsLogin || (!hasCustomLogin && isMachineLogin);
}

function findOnly(accounts: TGitAccount[]) {
  return accounts.length === 1 ? accounts[0] : null;
}

export function isSameAccount(account: TGitAccountKey, other: TGitAccountKey | null) {
  return account.host === other?.host && account.username === other.username;
}

// The project's commits follow the global config, even when that cannot be matched to one account.
export function isUsingGlobalDefault({ account, isLocal, hasCustomConfig }: TRepositoryAccount) {
  return !account && !isLocal && !hasCustomConfig;
}

// None of these is an account, so none may read like one.
export function describeOwnSettings({ account, isLocal }: TRepositoryAccount) {
  if (account) return "Previous project settings";

  return isLocal ? "Other name and email" : "Other Git settings";
}

// The same short answer wherever a project is shown.
export function describeCurrentAccount(
  repository: TRepositoryAccount,
  accounts: TGitAccount[],
  globalDefault: TGitGlobalDefault | undefined,
) {
  if (repository.account) return repository.account.username;
  if (isUsingGlobalDefault(repository)) {
    return describeGlobalDefault(findGlobalAccount(accounts, repository, globalDefault));
  }

  return findMatchingAccount(accounts, repository)?.username ?? describeOwnSettings(repository);
}

export function describeGlobalDefault(account: TGitAccount | null) {
  return account ? `${account.username} (default)` : "Global default";
}

export function describeRepository({ account, state, remotes }: TRepositoryAccount) {
  const notes: string[] = [];

  if (state === "changed") {
    notes.push("This project's Git settings no longer match this account. Select it again to apply them.");
  }

  if (state === "signed-out") {
    notes.push("This account is signed out on this device. Sign in again to push and pull.");
  }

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
