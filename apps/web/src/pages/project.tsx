import { FolderGit2, Hammer, Languages, Layers, Package } from "lucide-react";
import { useParams } from "react-router";
import OverviewCard from "@/components/overview-card";
import PageIntro from "@/components/page-intro";
import RefreshButton from "@/components/refresh-button";
import StackBadges from "@/components/stack-badges";
import EmptyState from "@/components/states/empty-state";
import QueryFallback from "@/components/states/query-fallback";
import { toast } from "@/components/ui/toast";
import ProjectBookmarksSection from "@/features/bookmarks/project-bookmarks-section";
import DockerPanel from "@/features/docker/docker-panel";
import ModPanels from "@/features/mods/mod-panels";
import AddAppButton from "@/features/projects/apps/add-app-button";
import ProjectAppsSection from "@/features/projects/apps/project-apps-section";
import { describeApiError } from "@/services/api/axios";
import { useGetProjectById, useScanProject } from "@/services/projects/projects";
import { formatDate } from "@/utils/date";
import { TONES } from "@/utils/tone";

function ProjectPage() {
  const { projectId = "" } = useParams();

  const projectQuery = useGetProjectById(projectId);
  const project = projectQuery.data;
  const scanMutation = useScanProject(projectId);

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
  const hasApps =
    Boolean(metadata?.isMonorepo) || project.packages.length > 0 || project.appChoices.some(({ isHidden }) => isHidden);

  const handleScan = () =>
    scanMutation.mutate(undefined, {
      onError: (error) =>
        toast.add({
          title: "Couldn't scan the project",
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  return (
    <div className="space-y-4 [&>section~section]:pt-4">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <PageIntro icon={FolderGit2} category="Project" title={project.name} description={project.path} />
        <div className="flex shrink-0 items-center gap-3">
          {metadata?.lastScannedAt && (
            <span className="text-muted-foreground text-xs">Scanned {formatDate(metadata.lastScannedAt)}</span>
          )}
          <RefreshButton label="Scan again" isRefreshing={scanMutation.isPending} onRefresh={handleScan} />
        </div>
      </div>

      {!metadata ? (
        <EmptyState
          icon={Layers}
          title="No stack detected yet"
          description="We haven't scanned this project's files yet. Select Scan again to detect its stack."
        />
      ) : (
        <>
          <section className="space-y-4">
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
              <StackBadges stack={metadata} appCount={project.packages.length} showEmpty />
              {!hasApps && (
                <div className="ml-auto">
                  <AddAppButton projectId={projectId} />
                </div>
              )}
            </div>
          </section>

          {hasApps && <ProjectAppsSection project={project} />}
        </>
      )}

      <ProjectBookmarksSection projectId={projectId} />

      <DockerPanel projectId={projectId} />

      <ModPanels place="project" />
    </div>
  );
}

export default ProjectPage;
