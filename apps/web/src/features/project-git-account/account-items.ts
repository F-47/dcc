import type { TGitAccount, TGitGlobalDefault, TGitGlobalIdentity, TRepositoryAccount } from "@deveye/shared";
import { isGlobalDefault } from "../git-accounts/account-status";
import {
  canPushWithoutSelecting,
  canSetUpSsh,
  describeGlobalDefault,
  describeOwnSettings,
  findGlobalAccount,
  findMatchingAccount,
  findUsableAccounts,
  isSameAccount,
  isUsingGlobalDefault,
} from "./git-account";

type TMenuState = {
  repository: TRepositoryAccount;
  accounts: TGitAccount[];
  globalDefault: TGitGlobalDefault | undefined;
};

export type TAccountItem = {
  // Without an account, the item stands for what the project uses when none is selected.
  account: TGitAccount | null;
  label: string;
  detail: string;
  hint: string | null;
  isChecked: boolean;
};

export function buildAccountItems(menu: TMenuState): TAccountItem[] {
  const listed = findListedAccounts(menu);
  const hasSeveralHosts = new Set(listed.map(({ host }) => host)).size > 1;
  const checked = findCheckedAccount(menu);

  const items = listed.map((account): TAccountItem => {
    const isChecked = account === checked;

    return {
      account,
      label: hasSeveralHosts ? `${account.username} on ${account.host}` : account.username,
      detail: describeIdentity(isChecked ? menu.repository : account),
      hint: describeHint(account, menu),
      isChecked,
    };
  });

  // An account that matches the project's own identity already stands for it.
  return findMatchingAccount(menu.accounts, menu.repository) ? items : [buildBaseItem(menu), ...items];
}

function buildBaseItem(menu: TMenuState): TAccountItem {
  const { repository, accounts, globalDefault } = menu;

  return {
    account: null,
    label: hasOwnSettings(repository)
      ? describeOwnSettings(repository)
      : describeGlobalDefault(findGlobalAccount(accounts, repository, globalDefault)),
    detail: describeBaseDetail(menu),
    hint: null,
    isChecked: !repository.account,
  };
}

function describeBaseDetail({ repository, accounts, globalDefault }: TMenuState) {
  const { account: selected } = repository;

  if (hasOwnSettings(repository)) {
    return selected ? "Puts back what the project had before" : describeIdentity(repository);
  }

  const globalAccount = findGlobalAccount(accounts, repository, globalDefault);

  return globalAccount && isSameAccount(globalAccount, selected)
    ? "Follows the global default if it changes"
    : describeIdentity(globalDefault);
}

// The global default already is its account, and a selected account stays listed after it is signed out.
function findListedAccounts(menu: TMenuState) {
  const { repository, accounts, globalDefault } = menu;
  const usable = findUsableAccounts(accounts, repository.remotes);
  const checked = findCheckedAccount(menu);
  const globalAccount = hasOwnSettings(repository) ? null : findGlobalAccount(accounts, repository, globalDefault);

  return accounts.filter((account) => account === checked || (usable.includes(account) && account !== globalAccount));
}

function findCheckedAccount({ repository, accounts }: TMenuState) {
  return (
    accounts.find((account) => isSameAccount(account, repository.account)) ?? findMatchingAccount(accounts, repository)
  );
}

// What the project uses without a selected account: its own settings if it has any, or the global default.
function hasOwnSettings(repository: TRepositoryAccount) {
  return repository.account ? repository.hasPreviousConfig : !isUsingGlobalDefault(repository);
}

function describeHint(account: TGitAccount, menu: TMenuState) {
  const { repository, accounts, globalDefault } = menu;

  if (account === findMatchingAccount(accounts, repository)) {
    return canPushWithoutSelecting(account, repository, globalDefault)
      ? "Set in this project"
      : "Set in this project. Select it to set who pushes.";
  }

  if (isSameAccount(account, repository.account)) {
    const usesSshKey = repository.remotes.some(({ protocol, auth }) => protocol === "ssh" && auth === "account");

    if (usesSshKey) return "Signs in with its SSH key";

    if (account.hasSshKey) return null;

    return canSetUpSsh(account, repository.remotes) ? "No SSH key yet. Set it up from this menu." : "No SSH key yet";
  }

  if (!repository.account && hasOwnSettings(repository) && account.email === repository.email?.toLowerCase()) {
    return "Same email as this project. Select it to use its login too.";
  }

  if (isGlobalDefault(account, globalDefault) && !canPushWithoutSelecting(account, repository, globalDefault)) {
    return "Commits like the global default, and also sets who pushes.";
  }

  return account.hasSshKey ? null : "No SSH key yet";
}

function describeIdentity(identity: TGitGlobalIdentity | undefined) {
  if (!identity?.email) return "No commit identity yet";

  return `Commits as ${identity.name ?? "no name"} · ${identity.email}`;
}
