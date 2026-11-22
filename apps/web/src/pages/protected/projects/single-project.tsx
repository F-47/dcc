import { Boxes, FolderGit2, Hammer, Languages, Layers, Package, RefreshCw } from "lucide-react";
import { useParams } from "react-router";
import EmptyState from "@/components/empty-state";
import OverviewCard from "@/components/overview-card";
import PageIntro from "@/components/page-intro";
import QueryFallback from "@/components/query-fallback";
import StackBadges from "@/components/stack-badges";
import { Badge } from "@/components/ui/badge";
import { useGetProjectById } from "@/services/projects";
import { formatDateTime } from "@/utils/date";
import { TONES } from "@/utils/tone";

function SingleProjectOverview() {
  const { projectId = "" } = useParams();

  const projectQuery = useGetProjectById(projectId);
  const { data: project, refetch, isFetching } = projectQuery;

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

  const metadata = project.metadata;
  const packages = project.packages ?? [];

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <PageIntro icon={FolderGit2} category="Project" title={project.name} description={project.path} />
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isFetching}
          className="border-border text-muted-foreground hover:text-foreground inline-flex h-10 items-center gap-2 rounded-lg border px-4 text-sm transition-colors disabled:opacity-50"
        >
          <RefreshCw className={`size-4 ${isFetching ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </div>

      {!metadata ? (
        <EmptyState
          icon={Layers}
          title="No stack detected yet"
          description="We haven't scanned this project's files yet. Detection runs automatically when the project is added or its path changes."
        />
      ) : (
        <>
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-foreground text-lg font-semibold">Stack</h2>
                <p className="text-muted-foreground text-sm">Detected from the project's files and dependencies.</p>
              </div>

              {metadata.lastScannedAt && (
                <span className="text-muted-foreground text-xs">Scanned {formatDateTime(metadata.lastScannedAt)}</span>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <OverviewCard label="Language" value={metadata.language ?? "Unknown"} icon={Languages} tone={TONES[0]} />
              <OverviewCard
                label="Framework"
                value={metadata.framework ?? "None detected"}
                icon={Layers}
                tone={TONES[1]}
              />
              <OverviewCard
                label="Build tool"
                value={metadata.buildTool ?? "None detected"}
                icon={Hammer}
                tone={TONES[2]}
              />
              <OverviewCard
                label="Package manager"
                value={metadata.packageManager ?? "Unknown"}
                icon={Package}
                tone={TONES[3]}
              />
            </div>

            <div className="border-border flex flex-wrap items-center gap-2 rounded-xl border p-4">
              <span className="text-muted-foreground mr-1 text-xs font-medium tracking-widest uppercase">Detected</span>
              <StackBadges stack={metadata} showEmpty />
            </div>
          </section>

          {metadata.isMonorepo && (
            <section className="space-y-4">
              <div>
                <h2 className="text-foreground text-lg font-semibold">Workspace packages</h2>
                <p className="text-muted-foreground text-sm">
                  {packages.length} {packages.length === 1 ? "package" : "packages"} detected in this monorepo.
                </p>
              </div>

              {packages.length === 0 ? (
                <EmptyState
                  icon={Boxes}
                  title="No packages found"
                  description="This repository looks like a monorepo, but no nested package.json files were found within the scan limits."
                />
              ) : (
                <div className="border-border divide-border divide-y rounded-xl border">
                  {packages.map((pkg) => (
                    <div
                      key={pkg.id}
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-1">
                        <p className="text-foreground truncate font-medium">
                          <code className="bg-muted/50 mr-2 rounded px-1.5 py-0.5 text-xs">{pkg.path}</code>
                          {pkg.name ?? <span className="text-muted-foreground text-xs">unnamed package</span>}
                        </p>
                      </div>

                      <StackBadges stack={pkg} />
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {!metadata.isMonorepo && (
            <section className="border-border space-y-3 rounded-xl border p-5">
              <div className="flex items-center gap-2">
                <Badge variant="secondary">Single package</Badge>
              </div>
              <p className="text-muted-foreground text-sm">
                This project is a single package, not a monorepo — its stack is reported at the project level above.
              </p>
            </section>
          )}
        </>
      )}
    </div>
  );
}

export default SingleProjectOverview;
