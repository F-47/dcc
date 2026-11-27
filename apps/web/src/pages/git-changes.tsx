import { cn } from "cn";
import { CheckCircle2, FileDiff, FolderGit2, RefreshCw, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { useParams } from "react-router";
import EmptyState from "@/components/empty-state";
import PageIntro from "@/components/page-intro";
import QueryFallback from "@/components/query-fallback";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import ChangedFileRow from "@/features/git/changed-file-row";
import { CHANGE_GROUPS, groupGitFiles, type TChangeGroup } from "@/features/git/git-status";
import { describeApiError } from "@/services/axios";
import { useGetProjectEditors, useOpenFileInEditor } from "@/services/editors";
import { useGetGitStatus } from "@/services/git";
import { STATE_TONES } from "@/utils/tone";

const GROUP_TONES: Record<TChangeGroup, string> = {
  conflicts: STATE_TONES.destructive,
  staged: STATE_TONES.success,
  unstaged: STATE_TONES.warning,
  untracked: STATE_TONES.neutral,
};

function GitChangesPage() {
  const { projectId = "" } = useParams();
  const [filter, setFilter] = useState("");

  const statusQuery = useGetGitStatus(projectId);
  const status = statusQuery.data;
  const { data: editors } = useGetProjectEditors(projectId);
  const openFileMutation = useOpenFileInEditor(projectId);
  const editorName = editors?.editors.find(({ id }) => id === editors.suggested)?.name;

  const canOpen = (code: string, path: string) => Boolean(editorName) && code !== "D" && !path.endsWith("/");

  const handleOpenFile = (path: string) => {
    openFileMutation.mutate(
      { path },
      {
        onError: (error) => {
          toast.add({
            title: `Couldn't open ${path}`,
            description: describeApiError(error, `Couldn't open the file in ${editorName}`),
            type: "error",
          });
        },
      },
    );
  };

  const needle = filter.trim().toLowerCase();
  const groups = useMemo(() => {
    const files = (status?.files ?? []).filter(
      (file) =>
        !needle || file.path.toLowerCase().includes(needle) || file.originalPath?.toLowerCase().includes(needle),
    );

    return groupGitFiles(files);
  }, [status, needle]);

  if (!status) {
    return (
      <QueryFallback
        query={statusQuery}
        loadingLabel="Reading working tree..."
        errorTitle="Couldn't load changes"
        errorFallback="We couldn't read this repository's status."
        backTo={{ to: `/projects/${projectId}/git`, label: "Back to Git" }}
      />
    );
  }

  const visibleGroups = CHANGE_GROUPS.filter(({ key }) => groups[key].length > 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <PageIntro
          icon={FileDiff}
          category="Source control"
          title="Changes"
          description={[
            status.branch ? `Uncommitted changes on ${status.branch}.` : "Uncommitted changes in the working tree.",
            editorName && status.files.length > 0 && `Click a file to open it in ${editorName}.`,
          ]
            .filter(Boolean)
            .join(" ")}
        />
        <Button variant="outline" onClick={() => statusQuery.refetch()} disabled={statusQuery.isFetching}>
          <RefreshCw className={`size-4 ${statusQuery.isFetching ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {!status.isGitRepository ? (
        <EmptyState
          icon={FolderGit2}
          title="No Git repository"
          description="This project isn't a Git repository, so there are no changes to show."
        />
      ) : status.files.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="Working tree clean"
          description="There are no uncommitted changes in this project."
        />
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-2">
              {CHANGE_GROUPS.map(({ key, label }) => (
                <span key={key} className={cn("rounded-full border px-3 py-1 text-xs", GROUP_TONES[key])}>
                  {label} <span className="font-semibold tabular-nums">{groups[key].length}</span>
                </span>
              ))}
            </div>

            <div className="relative w-full sm:max-w-xs">
              <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
              <Input
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                placeholder="Filter by path..."
                className="pl-9"
              />
            </div>
          </div>

          {visibleGroups.length === 0 ? (
            <EmptyState icon={Search} title="No matching files" description={`No changed files match "${filter}".`} />
          ) : (
            visibleGroups.map(({ key, label, description }) => (
              <section key={key} className="overflow-hidden rounded-xl border">
                <div className="bg-muted/30 flex items-center justify-between border-b px-4 py-3">
                  <div>
                    <h2 className="text-sm font-medium">{label}</h2>
                    <p className="text-muted-foreground text-xs">{description}</p>
                  </div>
                  <span className="text-muted-foreground text-xs tabular-nums">
                    {groups[key].length} {groups[key].length === 1 ? "file" : "files"}
                  </span>
                </div>

                <ul className="divide-border divide-y">
                  {groups[key].map(({ file, code }) => (
                    <ChangedFileRow
                      key={`${key}-${file.path}`}
                      file={file}
                      code={code}
                      editorName={editorName}
                      onOpen={canOpen(code, file.path) ? () => handleOpenFile(file.path) : undefined}
                    />
                  ))}
                </ul>
              </section>
            ))
          )}
        </>
      )}
    </div>
  );
}

export default GitChangesPage;
