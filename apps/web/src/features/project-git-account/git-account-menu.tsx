import { cn } from "cn";
import { Check, ChevronDown, CircleUser, PlugZap, RotateCcw, Settings2, TriangleAlert } from "lucide-react";
import { Link } from "react-router";
import type { TRepositoryRemote } from "@dcc/shared";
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
import { useGetGitAccounts } from "@/services/git-accounts";
import { describeRepository, findDefaultAccount, findUsableAccounts } from "./git-account";
import GitAccountDialogs from "./git-account-dialogs";
import { useGitAccountSelection } from "./use-git-account-selection";

type Props = {
  projectId: string;
};

function GitAccountMenu({ projectId }: Props) {
  const { data: repository } = useGetRepositoryAccount(projectId);
  const { data: accounts = [] } = useGetGitAccounts();
  const selection = useGitAccountSelection(projectId, repository);
  const resetMutation = useResetRepositoryAccount(projectId);
  const checkMutation = useCheckRepositoryAccount(projectId);

  if (!repository) return null;

  const { account: selected, state, remotes } = repository;
  const isPending = selection.isPending || resetMutation.isPending || checkMutation.isPending;
  const needsAttention = state === "changed" || state === "signed-out";
  const notes = describeRepository(repository);

  const usableAccounts = findUsableAccounts(accounts, remotes);
  const defaultAccount = findDefaultAccount(accounts, repository);
  const current = selected ?? defaultAccount;

  const handleError = (error: Error) => {
    toast.add({
      title: "Error changing Git account",
      description: describeApiError(error, "Couldn't change the Git account"),
      type: "error",
    });
  };

  const handleReset = () => {
    resetMutation.mutate(undefined, {
      onSuccess: () => {
        toast.add({
          title: "Git account removed from project",
          description: "The project's previous Git settings were put back.",
          type: "success",
        });
      },
      onError: handleError,
    });
  };

  const handleCheck = () => {
    checkMutation.mutate(undefined, {
      onSuccess: ({ isConnected, remote, message }) => {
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
              {needsAttention ? <TriangleAlert className="text-warning size-4" /> : <CircleUser className="size-4" />}
              <span className="truncate">{isPending ? "Working..." : (current?.username ?? "Select Git account")}</span>
              <ChevronDown className="text-muted-foreground size-4" />
            </Button>
          }
        />

        <DropdownMenuContent align="end" className="w-80">
          <div className="space-y-1 px-1.5 py-1 text-xs">
            <p className="text-sm font-medium">
              {current ? `${current.username} on ${current.host}` : "No account selected"}
            </p>
            {defaultAccount && <p className="text-muted-foreground">Using your computer's default Git account</p>}
            <p className="text-muted-foreground break-all">
              Commits as {repository.name ?? "no name"} · {repository.email ?? "no email"}
            </p>
            {notes.map((note) => (
              <p key={note} className="text-muted-foreground">
                {note}
              </p>
            ))}
          </div>

          <DropdownMenuSeparator />

          <DropdownMenuGroup>
            <DropdownMenuLabel>{current ? "Switch account" : "Select account"}</DropdownMenuLabel>
            {usableAccounts.length === 0 && (
              <p className="text-muted-foreground px-1.5 py-1 text-xs">
                No signed-in account matches {describeHosts(remotes)}.
              </p>
            )}
            {usableAccounts.map((account) => {
              const isCurrent = current?.host === account.host && current.username === account.username;

              return (
                <DropdownMenuItem
                  key={`${account.host}/${account.username}`}
                  onClick={() => account !== defaultAccount && selection.select(account)}
                >
                  <Check className={cn(!isCurrent && "invisible")} />
                  <span className="min-w-0">
                    <span className="block truncate">
                      {account.username}
                      {isCurrent && <span className="sr-only"> (current)</span>}
                    </span>
                    <span className="text-muted-foreground block truncate text-xs">
                      {account.host} · {account.email ?? "no commit email yet"}
                    </span>
                  </span>
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuGroup>

          <DropdownMenuSeparator />

          {remotes.length > 0 && (
            <DropdownMenuItem onClick={handleCheck}>
              <PlugZap />
              Check connection
            </DropdownMenuItem>
          )}
          {selected && (
            <DropdownMenuItem onClick={handleReset}>
              <RotateCcw />
              Use default account
            </DropdownMenuItem>
          )}
          <DropdownMenuItem render={<Link to="/git-accounts" />}>
            <Settings2 />
            Manage accounts
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <GitAccountDialogs repository={repository} selection={selection} />
    </>
  );
}

function describeHosts(remotes: TRepositoryRemote[]) {
  return remotes.length > 0 ? [...new Set(remotes.map(({ host }) => host))].join(" or ") : "this project";
}

export default GitAccountMenu;
