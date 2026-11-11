import { useState } from "react";
import { useParams, Link } from "react-router";
import {
  GitCommitHorizontal,
  GitBranch,
  Clock3,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  History,
  AlertCircle,
  ArrowLeft,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useGetGitBranches, useGetGitCommits } from "@/services/git";
import { describeApiError } from "@/services/axios";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import PageIntro from "@/components/page-intro";

const PAGE_SIZE = 20;

function formatCommitDate(date: string) {
  const parsedDate = new Date(date);

  if (Number.isNaN(parsedDate.getTime())) return date;

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(parsedDate);
}

function GitHistory() {
  const { projectId } = useParams();

  const [branch, setBranch] = useState("");
  const [offset, setOffset] = useState(0);

  const branchesQuery = useGetGitBranches(projectId ?? "");

  const commitsQuery = useGetGitCommits(projectId ?? "", {
    limit: PAGE_SIZE,
    offset,
    ...(branch && { branch }),
  });

  const commits = commitsQuery.data?.data.items ?? [];
  const pagination = commitsQuery.data?.data.pagination;
  const branches = branchesQuery.data?.data ?? [];

  const currentPage = Math.floor(offset / PAGE_SIZE) + 1;

  if (!projectId) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <p className="text-muted-foreground text-sm">Project ID is missing.</p>
      </div>
    );
  }

  return (
    <main className="space-y-4">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <PageIntro
          icon={History}
          category="Source control"
          title="Git History"
          description="Browse commits and track changes across your project."
        />
        <Button variant="outline" onClick={() => commitsQuery.refetch()} disabled={commitsQuery.isFetching}>
          <RefreshCw className={`size-4 ${commitsQuery.isFetching ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>
      <div className="border-border bg-card flex flex-col gap-4 rounded-xl border p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <GitBranch className="text-muted-foreground size-4" />
          <span className="text-muted-foreground text-sm">Branch</span>
          <Select
            value={branch || "all"}
            onValueChange={(value) => {
              setBranch(value === "all" || !value ? "" : value);
              setOffset(0);
            }}
            disabled={branchesQuery.isPending || branches.length === 0}
          >
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Select branch" />
            </SelectTrigger>

            <SelectContent>
              <SelectGroup>
                <SelectItem value="all">All branches</SelectItem>

                {branches.map((item) => (
                  <SelectItem key={item.name} value={item.name}>
                    {item.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </div>

        <div className="text-muted-foreground flex items-center gap-2 text-xs">
          <Clock3 className="size-3.5" />
          Latest commits first
        </div>
      </div>

      {commitsQuery.isError && (
        <div className="border-destructive/20 bg-destructive/5 flex flex-col items-center rounded-xl border px-6 py-12 text-center">
          <div className="bg-destructive/10 text-destructive flex size-12 items-center justify-center rounded-xl">
            <AlertCircle className="size-6" />
          </div>

          <h2 className="mt-4 text-lg font-semibold">Couldn't load Git history</h2>

          <p className="text-muted-foreground mt-2 max-w-md text-sm">
            {describeApiError(commitsQuery.error, "Something went wrong while loading your commit history.")}
          </p>

          <Button variant="outline" className="mt-5" onClick={() => commitsQuery.refetch()}>
            <RefreshCw className="size-4" />
            Try again
          </Button>
        </div>
      )}

      {commitsQuery.isPending && !commitsQuery.isError && (
        <div className="border-border rounded-xl border">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="border-border flex items-start gap-4 border-b p-5 last:border-0">
              <div className="bg-muted mt-1 size-8 animate-pulse rounded-full" />
              <div className="flex-1 space-y-3">
                <div className="bg-muted h-4 w-2/3 animate-pulse rounded" />
                <div className="bg-muted h-3 w-1/3 animate-pulse rounded" />
              </div>
            </div>
          ))}
        </div>
      )}

      {!commitsQuery.isPending && !commitsQuery.isError && commits.length === 0 && (
        <div className="border-border flex flex-col items-center rounded-xl border border-dashed px-6 py-16 text-center">
          <div className="bg-muted flex size-14 items-center justify-center rounded-2xl">
            <GitCommitHorizontal className="text-muted-foreground size-7" />
          </div>

          <h2 className="mt-5 text-lg font-semibold">No commits found</h2>

          <p className="text-muted-foreground mt-2 max-w-sm text-sm leading-6">
            There are no commits to display for this branch yet.
          </p>
        </div>
      )}

      {!commitsQuery.isPending && !commitsQuery.isError && commits.length > 0 && (
        <section className="border-border overflow-hidden rounded-xl border">
          <div className="border-border bg-muted/30 flex items-center justify-between border-b px-5 py-4">
            <div>
              <h2 className="font-medium">Commit history</h2>
              <p className="text-muted-foreground mt-1 text-xs">Page {currentPage}</p>
            </div>

            <span className="text-muted-foreground text-xs">{commits.length} commits</span>
          </div>

          <div className="divide-border divide-y">
            {commits.map((commit) => (
              <div
                key={commit.hash}
                className="group hover:bg-muted/30 flex items-start gap-4 px-5 py-5 transition-colors"
              >
                <div className="relative flex flex-col items-center">
                  <div className="bg-background border-border text-muted-foreground group-hover:text-foreground flex size-9 items-center justify-center rounded-full border transition-colors">
                    <GitCommitHorizontal className="size-4" />
                  </div>
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-foreground text-sm leading-6 font-medium break-words">{commit.message}</p>

                  <div className="text-muted-foreground mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                    <span className="text-foreground font-medium">{commit.author}</span>

                    <span>·</span>

                    <span>{formatCommitDate(commit.date)}</span>

                    {commit.authorEmail && (
                      <>
                        <span>·</span>
                        <span className="truncate">{commit.authorEmail}</span>
                      </>
                    )}
                  </div>
                </div>

                <code className="bg-muted text-muted-foreground shrink-0 rounded-md px-2 py-1 font-mono text-xs">
                  {commit.shortHash}
                </code>
              </div>
            ))}
          </div>

          <div className="border-border bg-muted/20 flex items-center justify-between border-t px-5 py-4">
            <p className="text-muted-foreground text-xs">Page {currentPage}</p>

            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                disabled={offset === 0 || commitsQuery.isFetching}
                onClick={() => setOffset((previous) => Math.max(0, previous - PAGE_SIZE))}
              >
                <ChevronLeft className="size-4" />
                Previous
              </Button>

              <Button
                size="sm"
                variant="outline"
                disabled={!pagination?.hasMore || commitsQuery.isFetching}
                onClick={() => setOffset((previous) => previous + PAGE_SIZE)}
              >
                Next
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        </section>
      )}
    </main>
  );
}

export default GitHistory;
