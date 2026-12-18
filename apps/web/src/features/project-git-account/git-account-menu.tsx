import { cn } from "cn";
import { Check, ChevronDown, CircleUser, Loader2, TriangleAlert } from "lucide-react";
import { useState } from "react";
import type { TGitAccount, TGitGlobalDefault, TRepositoryAccount, TRepositoryRemote } from "@dcc/shared";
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
import { useGetRepositoryAccount } from "@/services/git/git";
import { useGetGitAccounts, useGetGlobalGitDefault } from "@/services/git/git-accounts";
import { useGetProjectById } from "@/services/projects/projects";
import { isAddedManually } from "../git-accounts/account-status";
import SshKeyDialog from "../git-accounts/ssh-keys/ssh-key-dialog";
import { buildAccountItems, type TAccountItem } from "./account-items";
import { buildSshActions } from "./actions/ssh-actions";
import { useAccountReset } from "./actions/use-account-reset";
import { useConnectionCheck } from "./actions/use-connection-check";
import { useGitAccountSelection } from "./actions/use-git-account-selection";
import { useRemoteSwitch } from "./actions/use-remote-switch";
import { describeCurrentAccount, describeRepository, findUsableAccounts, isSameAccount } from "./git-account";
import GitAccountActions from "./git-account-actions";
import GitAccountDialogs from "./git-account-dialogs";

type Props = {
  projectId: string;
};

function GitAccountMenu({ projectId }: Props) {
  const { data: project } = useGetProjectById(projectId);
  const { data: repository, isPending: isRepositoryPending } = useGetRepositoryAccount(projectId);
  const { data: accounts, isPending: areAccountsPending } = useGetGitAccounts();
  const { data: globalDefault, isPending: isGlobalPending } = useGetGlobalGitDefault();

  if (!repository && !isRepositoryPending) return null;

  if (!repository || !accounts || areAccountsPending || isGlobalPending) {
    return <GitAccountPending username={project?.gitAccount?.username} />;
  }

  return (
    <LoadedGitAccountMenu
      projectId={projectId}
      repository={repository}
      accounts={accounts}
      globalDefault={globalDefault}
    />
  );
}

type TLoadedProps = {
  projectId: string;
  repository: TRepositoryAccount;
  accounts: TGitAccount[];
  globalDefault: TGitGlobalDefault | undefined;
};

function LoadedGitAccountMenu({ projectId, repository, accounts, globalDefault }: TLoadedProps) {
  const selection = useGitAccountSelection(projectId, repository);
  const accountReset = useAccountReset(projectId);
  const connectionCheck = useConnectionCheck(projectId);
  const remoteSwitch = useRemoteSwitch(projectId);
  const [isSshOpen, setIsSshOpen] = useState(false);

  const { account: selected, state, remotes } = repository;
  const isPending =
    selection.isPending || accountReset.isPending || connectionCheck.isPending || remoteSwitch.isPending;
  const needsAttention = state === "changed" || state === "signed-out";

  const ssh = buildSshActions({ repository, accounts, globalDefault, selection, remoteSwitch });
  const selectedKey = selected && `${projectId}/${selected.host}/${selected.username}`;
  const isVerified = state === "active" && selectedKey !== null && connectionCheck.verifiedKey === selectedKey;
  const notes = buildNotes(repository, accounts, isVerified);

  const handleItem = ({ account }: TAccountItem) => {
    if (account) selection.select(account);
    else if (selected) accountReset.reset();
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
              aria-busy={isPending}
              aria-label="Git account for this project"
            >
              <TriggerIcon isPending={isPending} needsAttention={needsAttention} />
              <span className="sr-only @2xl:not-sr-only @2xl:truncate">
                {describeCurrentAccount(repository, accounts, globalDefault)}
              </span>
              <ChevronDown className="text-muted-foreground size-4" />
            </Button>
          }
        />

        <DropdownMenuContent align="end" className="w-80">
          <AccountNotes notes={notes} />
          <AccountChoices
            items={buildAccountItems({ repository, accounts, globalDefault })}
            unmatchedHosts={findUsableAccounts(accounts, remotes).length > 0 ? null : describeHosts(remotes)}
            onSelect={handleItem}
          />

          <DropdownMenuSeparator />

          <GitAccountActions
            canCheck={remotes.length > 0}
            ssh={ssh}
            onCheck={() => connectionCheck.check(repository, selectedKey)}
            onSetUpSsh={() => setIsSshOpen(true)}
          />
        </DropdownMenuContent>
      </DropdownMenu>

      <GitAccountDialogs repository={repository} selection={selection} />
      {ssh && (
        <SshKeyDialog
          account={ssh.account}
          isOpen={isSshOpen}
          onClose={() => setIsSshOpen(false)}
          onConnected={ssh.handleConnected}
        />
      )}
    </>
  );
}

function AccountNotes({ notes }: { notes: string[] }) {
  if (notes.length === 0) return null;

  return (
    <>
      <div className="text-muted-foreground space-y-1 px-1.5 py-1 text-xs">
        {notes.map((note) => (
          <p key={note}>{note}</p>
        ))}
      </div>

      <DropdownMenuSeparator />
    </>
  );
}

type TAccountChoicesProps = {
  items: TAccountItem[];
  unmatchedHosts: string | null;
  onSelect: (item: TAccountItem) => void;
};

function AccountChoices({ items, unmatchedHosts, onSelect }: TAccountChoicesProps) {
  return (
    <DropdownMenuGroup>
      <DropdownMenuLabel>Account for this project</DropdownMenuLabel>
      {items.map((item) => (
        <AccountItem
          key={item.account ? `${item.account.host}/${item.account.username}` : "none"}
          item={item}
          onClick={() => onSelect(item)}
        />
      ))}
      {unmatchedHosts && (
        <p className="text-muted-foreground px-1.5 py-1 text-xs">No signed-in account matches {unmatchedHosts}.</p>
      )}
    </DropdownMenuGroup>
  );
}

function buildNotes(repository: TRepositoryAccount, accounts: TGitAccount[], isVerified: boolean) {
  const selectedAccount = accounts.find((account) => isSameAccount(account, repository.account));
  const notes = describeRepository(repository, selectedAccount);

  if (selectedAccount && isAddedManually(selectedAccount)) {
    notes.unshift(isVerified ? "Connection verified" : "Added manually");
  }

  return notes;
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
        <ChevronDown className="size-4" />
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
