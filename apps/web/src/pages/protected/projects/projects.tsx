import EmptyState from "@/components/empty-state";
import QueryErrorState from "@/components/query-error-state";
import { Button } from "@/components/ui/button";
import { useGetProjects } from "@/services/projects";
import { FolderGit2, FolderPlus, GitBranch, Plus, Search, ArrowUpRight, Clock3 } from "lucide-react";
import { Link } from "react-router";
import { useMemo, useState } from "react";
import PageIntro from "@/components/page-intro";

const PAGE_SIZE = 12;

function Projects() {
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);

  const { data: response, isPending, isError, error, refetch } = useGetProjects({ limit: PAGE_SIZE, offset });

  const projects = response?.data.items ?? [];
  const pagination = response?.data.pagination;
  const totalProjects = pagination?.total ?? 0;

  const filteredProjects = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return projects;

    return projects.filter(
      (project) => project.name.toLowerCase().includes(query) || project.path.toLowerCase().includes(query),
    );
  }, [projects, search]);

  if (isPending) {
    return <div className="text-ink-soft p-8 text-sm">Loading projects...</div>;
  }

  if (isError) {
    return (
      <div className="p-8">
        <QueryErrorState
          title="Couldn't load projects"
          error={error}
          fallback="We couldn't retrieve your projects."
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <PageIntro
          icon={FolderGit2}
          category="Workspace"
          title="Projects"
          description="Manage your projects and explore their repositories."
        />

        <Button
          render={
            <Link to="/projects/new">
              <Plus className="size-4" />
              Add project
            </Link>
          }
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Total projects" value={totalProjects} icon={FolderGit2} />
        <StatCard
          label="Recently opened"
          value={projects.filter((project) => project.lastOpenedAt).length}
          icon={Clock3}
        />

        <StatCard label="Workspace" value="Local" icon={GitBranch} />
      </div>

      <section className="space-y-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-ink text-lg font-semibold">All projects</h2>
            <p className="text-ink-soft text-sm">
              {totalProjects} {totalProjects === 1 ? "project" : "projects"} in your workspace
            </p>
          </div>

          <div className="relative w-full sm:max-w-xs">
            <Search className="text-ink-soft absolute top-1/2 left-3 size-4 -translate-y-1/2" />
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setOffset(0);
              }}
              placeholder="Search projects..."
              className="border-paper-line bg-paper text-ink placeholder:text-ink-soft focus:border-ink-soft h-10 w-full rounded-lg border pr-3 pl-9 text-sm outline-none"
            />
          </div>
        </div>

        {projects.length === 0 ? (
          <EmptyState
            icon={FolderPlus}
            title="No projects yet"
            description="Add your first local project to start exploring its Git history and repository information."
            action={
              <Button
                render={
                  <Link to="/projects/new">
                    <Plus className="size-4" />
                    Add your first project
                  </Link>
                }
              />
            }
          />
        ) : filteredProjects.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No projects found"
            description={`No projects match "${search}". Try another search term.`}
          />
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {filteredProjects.map((project) => (
                <Link
                  key={project.id}
                  to={`/projects/${project.id}`}
                  className="group border-paper-line bg-paper hover:border-ink-soft rounded-xl border p-5 transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="bg-paper-subtle flex size-11 items-center justify-center rounded-lg">
                      <FolderGit2 className="text-ink size-5" />
                    </div>

                    <ArrowUpRight className="text-ink-soft size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                  </div>

                  <div className="mt-5 space-y-2">
                    <h3 className="text-ink truncate font-semibold">{project.name}</h3>

                    <p className="text-ink-soft truncate text-xs" title={project.path}>
                      {project.path}
                    </p>
                  </div>

                  <div className="border-paper-line mt-5 flex items-center justify-between border-t pt-4">
                    <span className="text-ink-soft flex items-center gap-1.5 text-xs">
                      <GitBranch className="size-3.5" />
                      Local project
                    </span>

                    <span className="text-ink-soft text-xs">
                      {project.lastOpenedAt ? "Recently opened" : "Not opened yet"}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
            {totalProjects > PAGE_SIZE && (
              <div className="border-paper-line flex items-center justify-between border-t pt-4">
                <p className="text-ink-soft text-sm">
                  Showing {offset + 1}–{Math.min(offset + projects.length, totalProjects)} of {totalProjects}
                </p>

                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    disabled={offset === 0}
                    onClick={() => setOffset((current) => Math.max(0, current - PAGE_SIZE))}
                  >
                    Previous
                  </Button>

                  <Button
                    variant="outline"
                    disabled={!pagination?.hasMore}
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

function StatCard({ label, value, icon: Icon }: { label: string; value: string | number; icon: typeof FolderGit2 }) {
  return (
    <div className="border-paper-line space-y-3 rounded-xl border p-5">
      <div className="text-ink-soft flex items-center gap-2 text-sm">
        <Icon className="size-4" />
        {label}
      </div>

      <p className="text-ink text-2xl font-semibold tracking-tight">{value}</p>
    </div>
  );
}

export default Projects;
