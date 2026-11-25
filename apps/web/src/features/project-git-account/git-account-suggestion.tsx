import { CircleUser } from "lucide-react";
import { useEffect } from "react";
import type { TGetProject, TGitAccount, TRepositoryAccount } from "@dcc/shared";
import { Button } from "@/components/ui/button";
import { useGetRepositoryAccount } from "@/services/git";
import { useGetGitAccounts } from "@/services/git-accounts";
import { describeRepository, findDefaultAccount, findUsableAccounts } from "./git-account";
import GitAccountDialogs from "./git-account-dialogs";
import { useGitAccountSelection } from "./use-git-account-selection";

type Props = {
  project: TGetProject;
  onDone: () => void;
};

function GitAccountSuggestion({ project, onDone }: Props) {
  const projectId = String(project.id);
  const repositoryQuery = useGetRepositoryAccount(projectId);
  const accountsQuery = useGetGitAccounts();
  const repository = repositoryQuery.data;
  const selection = useGitAccountSelection(projectId, repository, onDone);

  const isLoading = repositoryQuery.isPending || accountsQuery.isPending;
  const accounts = findSuggestions(accountsQuery.data ?? [], repository);
  const hasNothingToSuggest = !isLoading && accounts.length === 0;

  useEffect(() => {
    if (hasNothingToSuggest) onDone();
  }, [hasNothingToSuggest, onDone]);

  if (!repository || accounts.length === 0) {
    return <p className="text-muted-foreground text-sm">Checking Git accounts...</p>;
  }

  return (
    <div className="grid gap-4">
      <div className="space-y-1">
        <p className="text-foreground font-medium">Choose a Git account for {project.name}</p>
        <p className="text-muted-foreground text-sm break-all">
          It now commits as {repository.name ?? "no name"} · {repository.email ?? "no email"}.
        </p>
        {describeRepository(repository).map((note) => (
          <p key={note} className="text-muted-foreground text-sm">
            {note}
          </p>
        ))}
      </div>

      <ul className="grid gap-2">
        {accounts.map((account) => (
          <li key={`${account.host}/${account.username}`}>
            <Button
              type="button"
              variant="outline"
              className="h-auto w-full justify-start gap-3 py-2"
              disabled={selection.isPending}
              onClick={() => selection.select(account)}
            >
              <CircleUser />
              <span className="min-w-0 text-left">
                <span className="block truncate">Use {account.username}</span>
                <span className="text-muted-foreground block truncate text-xs font-normal">
                  {account.host} · {account.email ?? "no commit email yet"}
                </span>
              </span>
            </Button>
          </li>
        ))}
      </ul>

      <div className="flex justify-end">
        <Button type="button" variant="ghost" disabled={selection.isPending} onClick={onDone}>
          Not now
        </Button>
      </div>

      <GitAccountDialogs repository={repository} selection={selection} />
    </div>
  );
}

function findSuggestions(accounts: TGitAccount[], repository: TRepositoryAccount | null | undefined) {
  if (!repository || repository.remotes.length === 0 || findDefaultAccount(accounts, repository)) return [];

  return findUsableAccounts(accounts, repository.remotes);
}

export default GitAccountSuggestion;
