import { cn } from "cn";
import { Check, ChevronDown, CircleUser, KeyRound, Loader2, PlugZap, Settings2, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import type { TGitAccount, TRepositoryRemote } from "@dcc/shared";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/axios";
import { useCheckRepositoryAccount, useGetRepositoryAccount, useResetRepositoryAccount } from "@/services/git";
import { useGetGitAccounts, useGetGlobalGitDefault } from "@/services/git-accounts";
import { useGetProjectById } from "@/services/projects";
import { isAddedManually } from "../git-accounts/account-status";
import SshKeyDialog from "../git-accounts/ssh-key-dialog";
import { buildAccountItems, type TAccountItem } from "./account-items";
import {
  canSetUpSsh,
  describeCurrentAccount,
  describeRepository,
  findSwitchableRemotes,
  findUsableAccounts,
  isSameAccount,
  isUsingGlobalDefault,
} from "./git-account";
import GitAccountDialogs from "./git-account-dialogs";
import RemoteSwitchItems from "./remote-switch-items";
import { useGitAccountSelection } from "./use-git-account-selection";
import { useRemoteSwitch } from "./use-remote-switch";

type Props = {
  projectId: string;
};

function GitAccountMenu({ projectId }: Props) {
  const { data: project } = useGetProjectById(projectId);
  const { data: repository, isPending: isRepositoryPending } = useGetRepositoryAccount(projectId);
  const { data: accounts = [], isPending: areAccountsPending } = useGetGitAccounts();
  const { data: globalDefault, isPending: isGlobalPending } = useGetGlobalGitDefault();
  const selection = useGitAccountSelection(projectId, repository);
  const resetMutation = useResetRepositoryAccount(projectId);
  const checkMutation = useCheckRepositoryAccount(projectId);
  const remoteSwitch = useRemoteSwitch(projectId, repository?.account?.username);
  const [verifiedKey, setVerifiedKey] = useState<string | null>(null);
  const [isSshOpen, setIsSshOpen] = useState(false);

  if (!repository && !isRepositoryPending) return null;

  if (!repository || areAccountsPending || isGlobalPending) {
    return <GitAccountPending username={project?.gitAccount?.username} />;
  }

  const { account: selected, state, remotes } = repository;
  const isPending =
    selection.isPending || resetMutation.isPending || checkMutation.isPending || remoteSwitch.isPending;
  const needsAttention = state === "changed" || state === "signed-out";
  const hasUsableAccount = findUsableAccounts(accounts, remotes).length > 0;

  const selectedAccount = accounts.find((account) => isSameAccount(account, selected));
  const notes = describeRepository(repository, selectedAccount);
  const selectedKey = selected && `${projectId}/${selected.host}/${selected.username}`;
  const isVerified = state === "active" && selectedKey !== null && verifiedKey === selectedKey;

  if (selectedAccount && isAddedManually(selectedAccount)) {
    notes.unshift(isVerified ? "Connection verified" : "Added manually");
  }

  const handleError = (error: Error) => {
    toast.add({
      title: "Error changing Git account",
      description: describeApiError(error, "Couldn't change the Git account"),
      type: "error",
    });
  };

  const handleReset = () => {
    resetMutation.mutate(undefined, {
      onSuccess: (updated) => {
        toast.add({
          title: "Git account removed from project",
          description: isUsingGlobalDefault(updated)
            ? "This project now uses the global default."
            : "This project's own Git settings were put back.",
          type: "success",
        });
      },
      onError: handleError,
    });
  };

  const handleSshConnected = (account: TGitAccount) => {
    const isUnused = remotes.some(({ auth, urlHost }) => auth === "ssh-key" && urlHost === account.host);
    // The key was set up from this project, so its HTTPS remote moves over to it right away.
    const [httpsRemote] = findSwitchableRemotes(account, remotes).toSsh;

    if (isUnused) selection.select(account);
    else if (httpsRemote) remoteSwitch.switchTo(httpsRemote, "ssh");
  };

  const handleItem = ({ account }: TAccountItem) => {
    if (account) selection.select(account);
    else if (selected) handleReset();
  };

  const handleCheck = () => {
    checkMutation.mutate(undefined, {
      onSuccess: ({ isConnected, remote, message }) => {
        // An SSH key or a login in the URL can connect too, which says nothing about this account.
        const usesAccount = remotes.filter(({ name }) => name === remote).every(({ auth }) => auth === "account");

        setVerifiedKey(isConnected && usesAccount ? selectedKey : null);
        toast.add({
          title: isConnected ? "Connection works" : "Connection failed",
          description: isConnected ? `Git can push to ${remote}.` : (message ?? `Git couldn't push to ${remote}.`),
          type: isConnected ? "success" : "error",
        });
      },
      onError: handleError,
    });
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="outline"
              className="h-auto max-w-56 gap-2 px-3 py-1.5"
              disabled={isPending}
              aria-label="Git account for this project"
            >
              <TriggerIcon isPending={isPending} needsAttention={needsAttention} />
              <span className="truncate">
                {isPending ? "Working..." : describeCurrentAccount(repository, accounts, globalDefault)}
              </span>
              <ChevronDown className="text-muted-foreground size-4" />
            </Button>
          }
        />

        <DropdownMenuContent align="end" className="w-80">
          {notes.length > 0 && (
            <>
              <div className="text-muted-foreground space-y-1 px-1.5 py-1 text-xs">
                {notes.map((note) => (
                  <p key={note}>{note}</p>
                ))}
              </div>

              <DropdownMenuSeparator />
            </>
          )}

          <DropdownMenuGroup>
            <DropdownMenuLabel>Account for this project</DropdownMenuLabel>
            {buildAccountItems({ repository, accounts, globalDefault }).map((item) => (
              <AccountItem
                key={item.account ? `${item.account.host}/${item.account.username}` : "none"}
                item={item}
                onClick={() => handleItem(item)}
              />
            ))}
            {!hasUsableAccount && (
              <p className="text-muted-foreground px-1.5 py-1 text-xs">
                No signed-in account matches {describeHosts(remotes)}.
              </p>
            )}
          </DropdownMenuGroup>

          <DropdownMenuSeparator />

          {remotes.length > 0 && (
            <DropdownMenuItem onClick={handleCheck}>
              <PlugZap />
              Check connection
            </DropdownMenuItem>
          )}
          {selectedAccount && canSetUpSsh(selectedAccount, remotes) && (
            <DropdownMenuItem onClick={() => setIsSshOpen(true)}>
              <KeyRound />
              Set up SSH for {selectedAccount.username}
            </DropdownMenuItem>
          )}
          {selectedAccount && (
            <RemoteSwitchItems account={selectedAccount} remotes={remotes} onSwitch={remoteSwitch.switchTo} />
          )}
          <DropdownMenuItem render={<Link to="/git-accounts" />}>
            <Settings2 />
            Manage accounts
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <GitAccountDialogs repository={repository} selection={selection} />
      {selectedAccount && (
        <SshKeyDialog
          account={selectedAccount}
          isOpen={isSshOpen}
          onClose={() => setIsSshOpen(false)}
          onConnected={() => handleSshConnected(selectedAccount)}
        />
      )}
    </>
  );
}

function GitAccountPending({ username }: { username: string | undefined }) {
  return (
    <span className="cursor-progress" title="Checking the Git account of this project">
      <Button
        variant="outline"
        className="text-muted-foreground h-auto max-w-56 gap-2 px-3 py-1.5 disabled:opacity-100"
        disabled
        aria-busy="true"
        aria-label={`Checking Git account${username ? ` ${username}` : ""}`}
      >
        <Loader2 className="size-4 animate-spin" />
        <span className="truncate">{username ?? "Checking account..."}</span>
      </Button>
    </span>
  );
}

function TriggerIcon({ isPending, needsAttention }: { isPending: boolean; needsAttention: boolean }) {
  if (isPending) return <Loader2 className="size-4 animate-spin" />;
  if (needsAttention) return <TriangleAlert className="text-warning size-4" />;

  return <CircleUser className="size-4" />;
}

type TAccountItemProps = {
  item: TAccountItem;
  onClick: () => void;
};

function AccountItem({ item: { label, detail, hint, isChecked }, onClick }: TAccountItemProps) {
  return (
    <DropdownMenuItem onClick={onClick}>
      <Check className={cn(!isChecked && "invisible")} />
      <span className="min-w-0">
        <span className="block truncate">
          {label}
          {isChecked && <span className="sr-only"> (current)</span>}
        </span>
        <span className="text-muted-foreground block truncate text-xs">{detail}</span>
        {hint && <span className="text-muted-foreground block text-xs">{hint}</span>}
      </span>
    </DropdownMenuItem>
  );
}

function describeHosts(remotes: TRepositoryRemote[]) {
  return remotes.length > 0 ? [...new Set(remotes.map(({ host }) => host))].join(" or ") : "this project";
}

export default GitAccountMenu;
