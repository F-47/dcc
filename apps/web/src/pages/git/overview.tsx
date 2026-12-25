import { FolderGit, FolderGit2, GitBranch, GitCommit, RefreshCw } from "lucide-react";
import { Link, useParams } from "react-router";
import OverviewCard from "@/components/overview-card";
import PageIntro from "@/components/page-intro";
import EmptyState from "@/components/states/empty-state";
import QueryErrorState from "@/components/states/query-error-state";
import QueryFallback from "@/components/states/query-fallback";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import BookmarkStar from "@/features/bookmarks/bookmark-star";
import ChangedFileRow from "@/features/git/changed-file-row";
import { primaryChangeCode } from "@/features/git/git-status";
import { useGetGitOverview } from "@/services/git/git";
import { useGetProjectById } from "@/services/projects/projects";
import { formatDate } from "@/utils/date";
import { STATE_TONES, TONES } from "@/utils/tone";

const CHANGES_PREVIEW_SIZE = 5;

function GitPage() {
  const { projectId } = useParams();

  const projectQuery = useGetProjectById(projectId ?? "");
  const project = projectQuery.data;

  const {
    data: overview,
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

  if (!project) {
    return (
      <QueryFallback
        query={projectQuery}
        loadingLabel="Loading project..."
        errorTitle="Couldn't load project"
        errorFallback="We couldn't retrieve this project."
        backTo={{ to: "/projects", label: "Back to projects" }}
      />
    );
  }

  const status = overview?.status;
  const commits = overview?.recentCommits.items ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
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
        {isGitPending ? (
          <div role="status" aria-label="Checking repository" className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <Skeleton key={index} className="h-29 rounded-xl" />
              ))}
            </div>
            <Skeleton className="h-24 rounded-xl" />
            <Skeleton className="h-64 rounded-xl" />
          </div>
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
              <OverviewCard
                label="Current branch"
                value={status.branch ?? "Detached HEAD"}
                icon={GitBranch}
                tone={TONES[0]}
              />
              <OverviewCard
                label="Working tree"
                value={status.isClean ? "Clean" : `${status.files.length} changed`}
                icon={FolderGit2}
                tone={status.isClean ? STATE_TONES.success : STATE_TONES.warning}
              />
              <OverviewCard label="Ahead" value={String(status.ahead)} icon={GitCommit} tone={TONES[1]} />
              <OverviewCard label="Behind" value={String(status.behind)} icon={GitCommit} tone={TONES[2]} />
            </div>

            <section className="border-border space-y-3 rounded-xl border p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-foreground font-semibold">Changed files ({status.files.length})</h3>
                {status.files.length > 0 && (
                  <Button
                    variant="outline"
                    nativeButton={false}
                    render={
                      <Link
                        to={`/projects/${projectId}/git/changes`}
                        className="text-muted-foreground hover:text-foreground text-sm"
                      >
                        View all changes
                      </Link>
                    }
                  />
                )}
              </div>
              {status.files.length === 0 ? (
                <p className="text-muted-foreground text-sm">No uncommitted changes.</p>
              ) : (
                <ul className="divide-border -mx-4 divide-y">
                  {status.files.slice(0, CHANGES_PREVIEW_SIZE).map((file) => (
                    <ChangedFileRow
                      key={file.path}
                      projectId={projectId}
                      file={file}
                      code={primaryChangeCode(file)}
                      fileActions={<BookmarkStar projectId={projectId} path={file.path} />}
                    />
                  ))}
                </ul>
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
                          {commit.author} · {formatDate(commit.date)}
                        </p>
                      </div>

                      <code className="bg-accent text-accent-foreground shrink-0 rounded-md px-2 py-0.5 text-xs">
                        {commit.shortHash}
                      </code>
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

export default GitPage;
