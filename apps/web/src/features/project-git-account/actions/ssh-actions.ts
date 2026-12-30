import {
  isSshRemoteOf,
  type TGitAccount,
  type TGitGlobalDefault,
  type TRepositoryAccount,
  type TRepositoryRemote,
} from "@deveye/shared";
import {
  canSetUpSsh,
  findGlobalAccount,
  findSwitchableRemotes,
  isSameAccount,
  isUsingGlobalDefault,
  remotesAfterSelecting,
} from "../git-account";
import type { TGitAccountSelection } from "./use-git-account-selection";
import type { TRemoteProtocol, useRemoteSwitch } from "./use-remote-switch";

type TSshActionsInput = {
  repository: TRepositoryAccount;
  accounts: TGitAccount[];
  globalDefault: TGitGlobalDefault | undefined;
  selection: TGitAccountSelection;
  remoteSwitch: ReturnType<typeof useRemoteSwitch>;
};

export type TSshActions = {
  account: TGitAccount;
  remotes: TRepositoryRemote[];
  canSetUp: boolean;
  switchRemote: (remote: string, protocol: TRemoteProtocol) => void;
  handleConnected: () => void;
};

// A project on the global default gets the SSH actions of that account; using one selects it first.
export function buildSshActions({
  repository,
  accounts,
  globalDefault,
  selection,
  remoteSwitch,
}: TSshActionsInput): TSshActions | null {
  const selected = accounts.find((account) => isSameAccount(account, repository.account));
  const account =
    selected ?? (isUsingGlobalDefault(repository) ? findGlobalAccount(accounts, repository, globalDefault) : null);

  if (!account) return null;

  const remotes = selected ? repository.remotes : remotesAfterSelecting(account, repository.remotes);

  const switchRemote = (remote: string, protocol: TRemoteProtocol) => {
    if (selected) remoteSwitch.switchTo(remote, protocol);
    else selection.select(account, () => remoteSwitch.switchTo(remote, protocol));
  };

  // The key was set up from this project, so its HTTPS remote moves over to it right away.
  const handleConnected = () => {
    const isUnused = remotes.some((remote) => remote.auth === "ssh-key" && isSshRemoteOf(remote, account));
    const [httpsRemote] = findSwitchableRemotes(account, remotes).toSsh;

    if (isUnused) selection.select(account);
    else if (httpsRemote) switchRemote(httpsRemote, "ssh");
  };

  return { account, remotes, canSetUp: canSetUpSsh(account, remotes), switchRemote, handleConnected };
}
