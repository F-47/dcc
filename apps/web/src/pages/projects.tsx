import { cn } from "cn";
import { Clock3, FolderGit2, FolderPlus, GitBranch, Plus, Search } from "lucide-react";
import { useState } from "react";
import { useSearchParams } from "react-router";
import PageIntro from "@/components/page-intro";
import EmptyState from "@/components/states/empty-state";
import QueryFallback from "@/components/states/query-fallback";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import ProjectCard from "@/features/projects/project-card";
import ProjectForm from "@/features/projects/project-form";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useGetProjectGroups, useGetProjects } from "@/services/projects/projects";
import { TONES } from "@/utils/tone";

const PAGE_SIZE = 12;
const STATS_SAMPLE_SIZE = 100;

function ProjectsPage() {
  const [searchInput, setSearchInput] = useState("");
  const [offset, setOffset] = useState(0);
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  const search = useDebouncedValue(searchInput.trim(), 300);
  const isSearching = search.length > 0;

  const { data: groups = [], isSuccess: hasGroups } = useGetProjectGroups();
  const groupParam = searchParams.get("group");
  const group = groupParam && (!hasGroups || groups.some(({ name }) => name === groupParam)) ? groupParam : null;

  const selectGroup = (name: string | null) => {
    setSearchParams(name ? { group: name } : {});
    setOffset(0);
  };

  const projectsQuery = useGetProjects({
    limit: PAGE_SIZE,
    offset,
    ...(isSearching ? { search } : {}),
    ...(group ? { group } : {}),
  });
  const response = projectsQuery.data;

  const { data: workspace } = useGetProjects({ limit: STATS_SAMPLE_SIZE, offset: 0 });

  if (!response) {
    return (
      <QueryFallback
        query={projectsQuery}
        loadingLabel="Loading projects..."
        errorTitle="Couldn't load projects"
        errorFallback="We couldn't retrieve your projects."
      />
    );
  }

  const projects = response.items;
  const pagination = response.pagination;
  const totalProjects = pagination.total ?? 0;
  const workspaceTotal = workspace?.pagination.total ?? 0;
  const openedCount = workspace?.items.filter((project) => project.lastOpenedAt).length ?? 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <PageIntro
          icon={FolderGit2}
          category="Workspace"
          title="Projects"
          description="Manage your projects and explore their repositories."
        />

        <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
          <DialogTrigger
            render={
              <Button>
                <Plus className="size-4" />
                Add project
              </Button>
            }
          />
          <DialogContent className="sm:max-w-[425px]">
            <DialogHeader>
              <DialogTitle>Add new project</DialogTitle>
              <DialogDescription>Add a local project to your workspace to start managing it.</DialogDescription>
            </DialogHeader>
            <ProjectForm setIsOpen={setIsCreateDialogOpen} />
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Total projects" value={workspaceTotal} icon={FolderGit2} tone={TONES[0]} />
        <StatCard label="Recently opened" value={openedCount} icon={Clock3} tone={TONES[1]} />
        <StatCard label="Workspace" value="Local" icon={GitBranch} tone={TONES[2]} />
      </div>

      <section className="space-y-4 pt-4">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-foreground text-lg font-semibold">{group ?? "All projects"}</h2>
            <p className="text-muted-foreground text-sm">
              {isSearching
                ? `${totalProjects} ${totalProjects === 1 ? "project" : "projects"} match "${search}"`
                : `${totalProjects} ${totalProjects === 1 ? "project" : "projects"} ${group ? "in this group" : "in your workspace"}`}
            </p>
          </div>

          <div className="relative w-full sm:max-w-xs">
            <Search className="text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <Input
              value={searchInput}
              onChange={(event) => {
                setSearchInput(event.target.value);
                setOffset(0);
              }}
              placeholder="Search projects..."
              className="border-border bg-background text-foreground placeholder:text-muted-foreground focus:border-ring h-10 w-full rounded-lg border pr-3 pl-9 text-sm outline-none"
            />
          </div>
        </div>

        {groups.length > 0 && (
          <div role="group" aria-label="Filter by group" className="flex flex-wrap gap-2">
            <GroupChip label="All" isActive={!group} onClick={() => selectGroup(null)} />
            {groups.map(({ name, count }) => (
              <GroupChip
                key={name}
                label={name}
                count={count}
                isActive={group === name}
                onClick={() => selectGroup(name)}
              />
            ))}
          </div>
        )}

        {projects.length === 0 ? (
          isSearching ? (
            <EmptyState
              icon={Search}
              title="No projects found"
              description={`No projects match "${search}". Try another search term.`}
            />
          ) : group ? (
            <EmptyState
              icon={FolderGit2}
              title={`No projects in ${group}`}
              description="Projects you put in this group will show up here."
              action={
                <Button variant="outline" onClick={() => selectGroup(null)}>
                  Show all projects
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={FolderPlus}
              title="No projects yet"
              description="Add your first local project to start exploring its Git history and repository information."
              action={
                <Button onClick={() => setIsCreateDialogOpen(true)}>
                  <Plus className="size-4" />
                  Add your first project
                </Button>
              }
            />
          )
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {projects.map((project) => (
                <ProjectCard key={project.id} project={project} />
              ))}
            </div>

            {!isSearching && totalProjects > PAGE_SIZE && (
              <div className="border-border flex items-center justify-between border-t pt-4">
                <p className="text-muted-foreground text-sm">
                  Showing {Math.min(offset + 1, totalProjects)}–{Math.min(offset + projects.length, totalProjects)} of{" "}
                  {totalProjects}
                </p>

                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    disabledReason={offset === 0 && "This is the first page"}
                    onClick={() => setOffset((current) => Math.max(0, current - PAGE_SIZE))}
                  >
                    Previous
                  </Button>

                  <Button
                    variant="outline"
                    disabledReason={!pagination?.hasMore && "This is the last page"}
                    onClick={() => setOffset((current) => current + PAGE_SIZE)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

type TGroupChipProps = { label: string; count?: number; isActive: boolean; onClick: () => void };

function GroupChip({ label, count, isActive, onClick }: TGroupChipProps) {
  return (
    <Button
      variant={isActive ? "default" : "outline"}
      size="sm"
      aria-pressed={isActive}
      className="max-w-48 rounded-full"
      onClick={onClick}
    >
      <span className="truncate">{label}</span>
      {count !== undefined && <span className="opacity-70">{count}</span>}
    </Button>
  );
}

type TStatCardProps = { label: string; value: string | number; icon: typeof FolderGit2; tone: string };

function StatCard({ label, value, icon: Icon, tone }: TStatCardProps) {
  return (
    <Card>
      <CardContent className="flex items-start justify-between p-5">
        <div className="space-y-2">
          <p className="text-muted-foreground text-sm">{label}</p>
          <p className="text-2xl font-semibold tracking-tight">{value}</p>
        </div>

        <div className={cn("rounded-lg border p-2", tone)}>
          <Icon className="size-5" />
        </div>
      </CardContent>
    </Card>
  );
}

export default ProjectsPage;
