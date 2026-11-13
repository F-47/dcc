import EmptyState from "@/components/empty-state";
import OverviewCard from "@/components/overview-card";
import PageIntro from "@/components/page-intro";
import QueryErrorState from "@/components/query-error-state";
import { Button } from "@/components/ui/button";
import { useGetGitOverview } from "@/services/git";
import { useGetProjectById } from "@/services/projects";
import { formatDateTime } from "@/utils/date";
import { FolderGit, FolderGit2, GitBranch, GitCommit, RefreshCw } from "lucide-react";
import { Link, useParams } from "react-router";

type Props = {};

function Git({}: Props) {
  const { projectId } = useParams();

  const {
    data: projectResponse,
    isPending: isProjectPending,
    isError: isProjectError,
    error: projectError,
    refetch: refetchProject,
  } = useGetProjectById(projectId ?? "");

  const {
    data: gitResponse,
    isPending: isGitPending,
    isError: isGitError,
    error: gitError,
    refetch: refetchGit,
    isFetching: isGitFetching,
  } = useGetGitOverview(projectId ?? "");

  if (!projectId) {
    return (
      <EmptyState
        icon={FolderGit2}
        title="Project not found"
        description="The project ID is missing or invalid."
        action={<Link to="/projects">Back to projects</Link>}
      />
    );
  }

  if (isProjectPending) return <p className="text-muted-foreground p-8 text-sm">Loading project...</p>;

  if (isProjectError || !projectResponse?.data) {
    return (
      <QueryErrorState
        title="Couldn't load project"
        error={projectError}
        fallback="We couldn't retrieve this project."
        onRetry={() => refetchProject()}
        backTo={{ to: "/projects", label: "Back to projects" }}
      />
    );
  }

  const overview = gitResponse?.data;
  const status = overview?.status;
  const commits = overview?.recentCommits.items ?? [];

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <PageIntro
          icon={FolderGit}
          category="Version control"
          title="Git overview"
          description="Monitor your repository status, review uncommitted changes, and track recent commits."
        />
        <Button variant="outline" onClick={() => refetchGit()} disabled={isGitFetching}>
          <RefreshCw className={`size-4 ${isGitFetching ? "animate-spin" : ""}`} />
          Refresh Git
        </Button>
      </div>

      <section className="space-y-4">
        <h2 className="text-foreground text-lg font-semibold">Git overview</h2>
        {isGitPending ? (
          <p className="text-muted-foreground text-sm">Checking repository...</p>
        ) : isGitError ? (
          <QueryErrorState title="Couldn't retrieve Git information" error={gitError} onRetry={() => refetchGit()} />
        ) : !status?.isGitRepository ? (
          <EmptyState
            icon={FolderGit2}
            title="No Git repository"
            description="This project isn't connected to a Git repository yet. Initialize Git in its directory to start tracking changes."
          />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <OverviewCard label="Current branch" value={status.branch ?? "Detached HEAD"} icon={GitBranch} />
              <OverviewCard
                label="Working tree"
                value={status.isClean ? "Clean" : `${status.files.length} changed`}
                icon={FolderGit2}
              />
              <OverviewCard label="Ahead" value={String(status.ahead)} icon={GitCommit} />
              <OverviewCard label="Behind" value={String(status.behind)} icon={GitCommit} />
            </div>

            <section className="border-border space-y-3 rounded-xl border p-5">
              <h3 className="text-foreground font-semibold">Changed files</h3>
              {status.files.length === 0 ? (
                <p className="text-muted-foreground text-sm">No uncommitted changes.</p>
              ) : (
                <div className="divide-border divide-y">
                  {status.files.slice(0, 5).map((file, index) => (
                    <div key={`${file.path}-${index}`} className="flex items-center justify-between gap-4 py-3 text-sm">
                      <span className="text-foreground truncate">{file.path}</span>
                      <span className="text-muted-foreground shrink-0">{file.status}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="border-border space-y-3 rounded-xl border p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-foreground font-semibold">Recent commits</h3>
                <Button
                  variant="outline"
                  nativeButton={false}
                  render={
                    <Link
                      to={`/projects/${projectId}/git/history`}
                      className="text-muted-foreground hover:text-foreground text-sm"
                    >
                      View history
                    </Link>
                  }
                />
              </div>
              {commits.length === 0 ? (
                <p className="text-muted-foreground text-sm">No commits found.</p>
              ) : (
                <div className="divide-border divide-y">
                  {commits.map((commit) => (
                    <div key={commit.hash} className="flex items-center justify-between gap-4 py-3">
                      <div className="min-w-0">
                        <p className="text-foreground truncate text-sm font-medium">{commit.message}</p>
                        <p className="text-muted-foreground text-xs">
                          {commit.author} · {formatDateTime(commit.date)}
                        </p>
                      </div>

                      <code className="text-muted-foreground shrink-0 text-xs">{commit.shortHash}</code>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </section>
    </div>
  );
}

export default Git;
