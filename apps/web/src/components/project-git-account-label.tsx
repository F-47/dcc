import { cn } from "cn";
import { CircleUser } from "lucide-react";
import type { TGetProject } from "@deveye/shared";
import { describeCurrentAccount } from "@/features/project-git-account/git-account";
import type { ApiError } from "@/services/api/axios";
import { useGetRepositoryAccount } from "@/services/git/git";
import { useGetGitAccounts, useGetGlobalGitDefault } from "@/services/git/git-accounts";

type Props = {
  project: TGetProject;
  className?: string;
};

function ProjectGitAccountLabel({ project: { id, gitAccount }, className }: Props) {
  return (
    <span
      className={cn("text-muted-foreground flex min-w-0 items-center gap-1.5 text-xs", className)}
      title={gitAccount ? `Git account: ${gitAccount.username} on ${gitAccount.host}` : "Git account"}
    >
      <CircleUser className="size-3.5 shrink-0" aria-hidden="true" />
      <span className="truncate">{gitAccount?.username ?? <InheritedAccount projectId={String(id)} />}</span>
    </span>
  );
}

// Only a project without a selected account has to ask Git what it uses.
function InheritedAccount({ projectId }: { projectId: string }) {
  const repositoryQuery = useGetRepositoryAccount(projectId);
  const accountsQuery = useGetGitAccounts();
  const globalQuery = useGetGlobalGitDefault();
  const repository = repositoryQuery.data;

  if (repository === null) return "Not a Git repository";
  if (!repository && repositoryQuery.isError) return describeFailure(repositoryQuery.error);
  if (!repository || accountsQuery.isPending || globalQuery.isPending) return "Checking...";

  return describeCurrentAccount(repository, accountsQuery.data ?? [], globalQuery.data);
}

function describeFailure(error: unknown) {
  return (error as Partial<ApiError>).status === 404 ? "Folder unavailable" : "Couldn't check";
}

export default ProjectGitAccountLabel;
