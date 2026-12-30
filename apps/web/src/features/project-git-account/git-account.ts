import {
  canSwitchRemote,
  isRemoteOfAccount,
  isSshRemoteOf,
  type TGitAccount,
  type TGitAccountKey,
  type TGitGlobalDefault,
  type TRepositoryAccount,
  type TRepositoryRemote,
} from "@deveye/shared";
import { isGlobalDefault } from "../git-accounts/account-status";

export function findUsableAccounts(accounts: TGitAccount[], remotes: TRepositoryRemote[]) {
  return accounts.filter(
    (account) =>
      account.sources.length > 0 &&
      (remotes.length === 0 || remotes.some((remote) => isRemoteOfAccount(remote, account))),
  );
}

// The account a project acts as on the global default, so selecting it would change nothing.
export function findGlobalAccount(
  accounts: TGitAccount[],
  repository: TRepositoryAccount,
  globalDefault: TGitGlobalDefault | undefined,
) {
  return onlyOneOrNull(
    findUsableAccounts(accounts, repository.remotes).filter(
      (account) =>
        isGlobalDefault(account, globalDefault) && canPushWithoutSelecting(account, repository, globalDefault),
    ),
  );
}

// The account whose commit identity the project has in its own Git config.
export function findMatchingAccount(accounts: TGitAccount[], repository: TRepositoryAccount) {
  const { account: selected, isLocal, name, email, remotes } = repository;

  if (selected || !isLocal) return null;

  return onlyOneOrNull(
    findUsableAccounts(accounts, remotes).filter(
      (account) => account.name === name && account.email === email?.toLowerCase(),
    ),
  );
}

// SSH keys and logins in the URL push without an account. Otherwise the login for the whole machine
// decides, unless the project has credential settings of its own.
export function canPushWithoutSelecting(
  account: TGitAccount,
  { remotes, hasCustomLogin }: TRepositoryAccount,
  globalDefault: TGitGlobalDefault | undefined,
) {
  const needsLogin = remotes.some(({ auth }) => auth === "account" || auth === "default");
  const isMachineLogin = globalDefault?.pushers.some((key) => isSameAccount(account, key)) ?? false;

  return !needsLogin || (!hasCustomLogin && isMachineLogin);
}

function onlyOneOrNull(accounts: TGitAccount[]) {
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

export function describeRepository(repository: TRepositoryAccount, selectedAccount: TGitAccount | undefined) {
  const { state, remotes } = repository;
  const notes: string[] = [];

  if (state === "changed") {
    notes.push(describeChange(repository, selectedAccount));
  }

  if (state === "signed-out") {
    notes.push("This account is signed out on this device. Sign in again to push and pull.");
  }

  for (const remote of remotes) {
    const note = describeRemote(remote, selectedAccount);

    if (note && !notes.includes(note)) notes.push(note);
  }

  return notes;
}

function describeChange({ name, email }: TRepositoryAccount, account: TGitAccount | undefined) {
  if (!account) return "This project's Git settings no longer match its account. Select it again to apply them.";

  const { username } = account;

  return account.name === name && account.email === email?.toLowerCase()
    ? `This project's login settings no longer match ${username}. Select it again to apply them.`
    : `${username} now commits as ${account.name ?? "no name"} · ${account.email ?? "no email"}. Select it again to use that here.`;
}

// Remotes of the selected account that can switch to SSH once it has a key, or back to HTTPS.
export function findSwitchableRemotes(account: TGitAccountKey, remotes: TRepositoryRemote[]) {
  const switchable = (protocol: "https" | "ssh") =>
    remotes.filter((remote) => remote.auth === "account" && canSwitchRemote(remote, account, protocol));
  const toSsh = switchable("ssh");
  const toHttps = switchable("https");

  return { toSsh: uniqueNames(toSsh), toHttps: uniqueNames(toHttps) };
}

function uniqueNames(remotes: TRepositoryRemote[]) {
  return [...new Set(remotes.map(({ name }) => name))];
}

export function remotesAfterSelecting(account: TGitAccountKey, remotes: TRepositoryRemote[]): TRepositoryRemote[] {
  return remotes.map((remote) =>
    remote.protocol === "https" && remote.auth === "default" && remote.host === account.host
      ? { ...remote, auth: "account" }
      : remote,
  );
}

// An SSH remote waits for the key, and an HTTPS one can switch to it once it works.
export function canSetUpSsh(account: TGitAccount, remotes: TRepositoryRemote[]) {
  return remotes.some(
    (remote) =>
      needsSshKey(account, remote) &&
      (remote.protocol === "ssh" ? remote.auth === "ssh-key" : remote.auth === "account"),
  );
}

function needsSshKey(account: TGitAccount, remote: TRepositoryRemote) {
  const isAccountHost = remote.protocol === "ssh" ? isSshRemoteOf(remote, account) : remote.host === account.host;

  return isAccountHost && !account.hasSshKey;
}

function describeRemote(remote: TRepositoryRemote, account: TGitAccount | undefined) {
  const { name, host, auth } = remote;

  if (auth === "ssh-key") {
    return account && needsSshKey(account, remote)
      ? `${name} uses SSH. Set up SSH for ${account.username} to push as it.`
      : `${name} uses SSH, so your own SSH settings decide who pushes.`;
  }

  if (auth === "url") return `The URL of ${name} contains its own login, which Git uses instead of an account.`;
  if (auth === "insecure") return `${name} uses plain http, so DevEye doesn't send a login over it. Use https instead.`;
  if (account && auth === "default") return `${name} is on ${host}, so ${account.username} isn't used for it.`;

  return null;
}
