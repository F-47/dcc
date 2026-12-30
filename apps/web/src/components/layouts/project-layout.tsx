import { cn } from "cn";
import {
  Bot,
  FileCode2,
  FileDiff,
  FileKey2,
  FlaskConical,
  FolderGit2,
  GitBranch,
  History,
  House,
  LayoutDashboard,
  ListOrdered,
  ListTodo,
  Plug,
  ScrollText,
  ServerIcon,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useEffect, useRef } from "react";
import { Outlet, useLocation, useParams } from "react-router";
import { PROJECT_PAGES, type TProjectPage } from "@deveye/shared";
import SidebarTerminals from "@/features/ai/terminal/sidebar-terminals";
import TerminalDrawerSpacer from "@/features/ai/terminal/terminal-drawer-spacer";
import MissingFolderAlert from "@/features/projects/missing-folder-alert";
import { useUiConfig } from "@/hooks/use-ui-config";
import { useGetProjectById, useMarkProjectAsOpened } from "@/services/projects/projects";
import { arrangeItems } from "@/utils/arrange-items";
import { getProjectTone } from "@/utils/tone";
import PageLoading from "../states/page-loading";
import QueryFallback from "../states/query-fallback";
import AgentOfflineBanner from "./agent-offline-banner";
import AppBreadcrumb, { type TBreadcrumbItem } from "./breadcrumb";
import Header from "./header";
import Sidebar, { SidebarNavItem, SidebarNavLink, type TNavItem } from "./sidebar";

const READS_FOLDER = /^\/(git|code|ai|environment|tests|dev-servers$)/;

function ProjectLayout() {
  const { projectId = "" } = useParams();
  const { pathname } = useLocation();
  const { config } = useUiConfig();
  const openedProjectId = useRef<string | null>(null);

  const navigation: Record<TProjectPage, TNavItem> = {
    overview: {
      label: "Overview",
      href: `/projects/${projectId}`,
      icon: LayoutDashboard,
    },
    summary: {
      label: "Summary",
      href: `/projects/${projectId}/summary`,
      icon: ScrollText,
    },
    code: {
      label: "Code",
      href: `/projects/${projectId}/code`,
      icon: FileCode2,
      end: false,
    },
    git: {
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
          label: "Changes",
          href: `/projects/${projectId}/git/changes`,
          icon: FileDiff,
        },
        {
          label: "History",
          href: `/projects/${projectId}/git/history`,
          icon: History,
        },
      ],
    },
    todos: {
      label: "Todos",
      href: `/projects/${projectId}/todos`,
      icon: ListTodo,
    },
    ai: {
      label: "AI",
      href: `/projects/${projectId}/ai`,
      icon: Bot,
      children: [
        {
          label: "AI Overview",
          href: `/projects/${projectId}/ai`,
          icon: LayoutDashboard,
        },
        {
          label: "Skills",
          href: `/projects/${projectId}/ai/skills`,
          icon: Sparkles,
        },
        {
          label: "Subagents",
          href: `/projects/${projectId}/ai/subagents`,
          icon: Bot,
        },
        {
          label: "Workflows",
          href: `/projects/${projectId}/ai/workflows`,
          icon: ListOrdered,
        },
        {
          label: "MCP servers",
          href: `/projects/${projectId}/ai/mcp`,
          icon: Plug,
        },
        {
          label: "Permissions",
          href: `/projects/${projectId}/ai/permissions`,
          icon: ShieldCheck,
        },
      ],
    },
    "dev-servers": {
      label: "Dev Servers",
      href: `/projects/${projectId}/dev-servers`,
      icon: ServerIcon,
      end: false,
    },
    tests: {
      label: "Tests",
      href: `/projects/${projectId}/tests`,
      icon: FlaskConical,
    },
    environment: {
      label: "Environment",
      href: `/projects/${projectId}/environment`,
      icon: FileKey2,
    },
  };

  const projectQuery = useGetProjectById(projectId);
  const project = projectQuery.data;
  const { mutate: markAsOpened } = useMarkProjectAsOpened(projectId);

  useEffect(() => {
    if (!projectId || !project) return;
    if (openedProjectId.current === projectId) return;

    openedProjectId.current = projectId;
    markAsOpened();
  }, [projectId, project, markAsOpened]);

  if (projectQuery.isPending) {
    return (
      <div className="p-8">
        <PageLoading label="Loading project..." />
      </div>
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

  const basePath = `/projects/${projectId}`;

  const gitCrumb = { label: "Git", href: `${basePath}/git` };
  const aiCrumb = { label: "AI", href: `${basePath}/ai` };
  const skillsCrumb = { label: "Skills", href: `${basePath}/ai/skills` };
  const subagentsCrumb = { label: "Subagents", href: `${basePath}/ai/subagents` };
  const sectionCrumbs: Record<string, TBreadcrumbItem[]> = {
    "": [{ label: "Overview" }],
    "/summary": [{ label: "Summary" }],
    "/git": [{ label: "Git" }],
    "/git/changes": [gitCrumb, { label: "Changes" }],
    "/git/history": [gitCrumb, { label: "History" }],
    "/code": [{ label: "Code" }],
    "/ai": [{ label: "AI" }],
    "/ai/skills": [aiCrumb, { label: "Skills" }],
    "/ai/skill": [aiCrumb, skillsCrumb, { label: "Skill" }],
    "/ai/subagents": [aiCrumb, { label: "Subagents" }],
    "/ai/workflows": [aiCrumb, { label: "AI workflows" }],
    "/ai/mcp": [aiCrumb, { label: "MCP servers" }],
    "/ai/permissions": [aiCrumb, { label: "Permissions" }],
    "/ai/subagent": [aiCrumb, subagentsCrumb, { label: "Subagent" }],
    "/todos": [{ label: "Todos" }],
    "/environment": [{ label: "Environment" }],
    "/tests": [{ label: "Tests" }],
    "/dev-servers": [{ label: "Dev Servers" }],
    "/dev-servers/logs": [{ label: "Dev Servers", href: `${basePath}/dev-servers` }, { label: "Logs" }],
  };
  const section = pathname
    .slice(basePath.length)
    .replace(/\/$/, "")
    .replace(/^\/dev-servers\/[^/]+\/logs$/, "/dev-servers/logs")
    .replace(/^\/code\/.+$/, "/code")
    .replace(/^\/ai\/skills\/[^/]+$/, "/ai/skill")
    .replace(/^\/ai\/subagents\/[^/]+$/, "/ai/subagent");

  const breadcrumbItems: TBreadcrumbItem[] = [
    { label: "Projects", href: "/projects" },
    { label: project.name, href: basePath },
    ...(sectionCrumbs[section] ?? []),
  ];

  const sidebar = (
    <>
      <div className="border-border shrink-0 border-b p-3">
        <SidebarNavLink label="Home" href="/" icon={House} />
      </div>

      <nav className="min-h-0 flex-1 overflow-y-auto p-3">
        <div className="space-y-1">
          <div className="flex h-9 items-center gap-3 px-3">
            <div
              className={cn(
                "-mx-1 flex size-6 shrink-0 items-center justify-center rounded-md border",
                getProjectTone(project.id),
              )}
            >
              <FolderGit2 className="size-3.5" />
            </div>
            <p className="text-foreground truncate text-sm font-semibold" title={project.name}>
              {project.name}
            </p>
          </div>

          {arrangeItems(PROJECT_PAGES, config.projectSidebar).map((page) => (
            <SidebarNavItem key={page} item={navigation[page]} />
          ))}
        </div>
      </nav>
      <SidebarTerminals />
    </>
  );

  return (
    <div className="bg-background flex min-h-[calc(100dvh-var(--status-bar-height))]">
      <Sidebar>{sidebar}</Sidebar>

      <div className="flex min-w-0 flex-1 flex-col">
        <Header sidebar={sidebar}>
          <AppBreadcrumb items={breadcrumbItems} />
        </Header>

        <AgentOfflineBanner />

        <main className="mx-auto w-full min-w-0 flex-1 p-4 sm:p-8">
          {project.folderMissing && (
            <div className="mb-6">
              <MissingFolderAlert project={project} />
            </div>
          )}
          {!(project.folderMissing && READS_FOLDER.test(section)) && <Outlet />}
        </main>
        <TerminalDrawerSpacer />
      </div>
    </div>
  );
}

export default ProjectLayout;
