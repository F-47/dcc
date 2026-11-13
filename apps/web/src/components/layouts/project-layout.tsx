import AgentOfflineBanner from "@/components/agent-offline-banner";
import { useGetProjectById, useMarkProjectAsOpened } from "@/services/projects";
import {
  GitBranch,
  History,
  LayoutDashboard,
  LayoutGridIcon,
  ListTodo,
  ServerIcon,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef } from "react";
import { Outlet, useLocation, useParams } from "react-router";
import AppBreadcrumb, { type TBreadcrumbItem } from "../breadcrumb";
import QueryErrorState from "../query-error-state";
import Header from "./header";
import Sidebar, { SidebarNavItem } from "./siderbar";

type TNavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  children?: TNavItem[];
};

function ProjectLayout() {
  const { projectId = "" } = useParams();
  const { pathname } = useLocation();
  const openedProjectId = useRef<string | null>(null);

  const navigation: TNavItem[] = [
    {
      label: "Overview",
      href: `/projects/${projectId}`,
      icon: LayoutDashboard,
    },
    {
      label: "Git",
      href: `/projects/${projectId}/git`,
      icon: GitBranch,
      children: [
        {
          label: "Git Overview",
          href: `/projects/${projectId}/git`,
          icon: GitBranch,
        },
        {
          label: "History",
          href: `/projects/${projectId}/git/history`,
          icon: History,
        },
      ],
    },
    {
      label: "Todos",
      href: `/projects/${projectId}/todos`,
      icon: ListTodo,
    },
    {
      label: "Dev Servers",
      href: `/projects/${projectId}/dev-servers`,
      icon: ServerIcon,
    },
  ];

  const { data: response, isPending, isError, error, refetch } = useGetProjectById(projectId);
  const { mutate: markAsOpened } = useMarkProjectAsOpened(projectId);

  useEffect(() => {
    if (!projectId || !response?.data) return;
    if (openedProjectId.current === projectId) return;

    openedProjectId.current = projectId;
    markAsOpened();
  }, [projectId, response?.data, markAsOpened]);

  if (isPending) {
    return <div className="text-muted-foreground p-8 text-sm">Loading project...</div>;
  }

  if (isError || !response?.data) {
    return (
      <div className="p-8">
        <QueryErrorState
          title="Couldn't load project"
          error={error}
          fallback="We couldn't retrieve this project."
          onRetry={() => refetch()}
          backTo={{ to: "/projects", label: "Back to projects" }}
        />
      </div>
    );
  }

  const project = response.data;
  const basePath = `/projects/${projectId}`;

  const breadcrumbItems: TBreadcrumbItem[] = [
    { label: "Projects", href: "/projects" },
    { label: project.name, href: basePath },
    ...(pathname.endsWith("/git/history")
      ? [{ label: "Git", href: `${basePath}/git` }, { label: "History" }]
      : pathname.endsWith("/git")
        ? [{ label: "Git" }]
        : [{ label: "Overview" }]),
  ];

  return (
    <div className="bg-background flex h-dvh overflow-hidden">
      <Sidebar>
        <div className="border-border flex shrink-0 items-center gap-3 border-b p-4">
          <div className="bg-background border-border flex size-10 shrink-0 items-center justify-center rounded-lg border">
            <LayoutGridIcon className="text-foreground size-5" />
          </div>

          <div className="min-w-0">
            <p className="text-foreground truncate text-sm font-semibold">{project.name}</p>
            <p className="text-muted-foreground truncate text-xs">Project workspace</p>
          </div>
        </div>

        <nav className="min-h-0 flex-1 space-y-6 overflow-y-auto p-3">
          <div className="space-y-1">
            <p className="text-muted-foreground px-3 pb-2 text-xs font-medium tracking-widest uppercase">Workspace</p>

            {navigation.map((item) => (
              <SidebarNavItem key={item.href} item={item} />
            ))}
          </div>
        </nav>
      </Sidebar>

      <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col">
        <Header>
          <AppBreadcrumb items={breadcrumbItems} />
        </Header>

        <AgentOfflineBanner />

        <main className="mx-auto min-h-0 w-full min-w-0 flex-1 overflow-y-auto p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export default ProjectLayout;
