import { createBrowserRouter } from "react-router";
import DashboardLayout from "./components/layouts/dashboard-layout";
import ProjectLayout from "./components/layouts/project-layout";
import RootLayout from "./components/layouts/root-layout";
import AgentPage from "./pages/ai/agent";
import AgentsPage from "./pages/ai/agents";
import AiWorkflowsPage from "./pages/ai/ai-workflows";
import McpServersPage from "./pages/ai/mcp-servers";
import AiPage from "./pages/ai/overview";
import ProjectAiPage from "./pages/ai/project-ai";
import ProjectPermissionsPage from "./pages/ai/project-permissions";
import ProjectSkillsPage from "./pages/ai/project-skills";
import ProjectTerminalPage from "./pages/ai/project-terminal";
import SkillPage from "./pages/ai/skill";
import SkillsPage from "./pages/ai/skills";
import AuthGuard from "./pages/auth-guard";
import DashboardPage from "./pages/dashboard";
import DevServerLogsPage from "./pages/dev-servers/dev-server-logs";
import DevServersPage from "./pages/dev-servers/dev-servers";
import ProjectDevServersPage from "./pages/dev-servers/project-dev-servers";
import RouteError from "./pages/error";
import GitAccountsPage from "./pages/git/git-accounts";
import GitChangesPage from "./pages/git/git-changes";
import GitHistoryPage from "./pages/git/git-history";
import GitPage from "./pages/git/overview";
import NotFound from "./pages/not-found";
import PairPage from "./pages/pair";
import ProjectPage from "./pages/project";
import ProjectsPage from "./pages/projects";
import TodosPage from "./pages/todos";
import WorkflowEditorPage from "./pages/workflow-editor";
import WorkflowsPage from "./pages/workflows";

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    errorElement: <RouteError />,
    handle: {
      title: "DCC",
    },
    children: [
      {
        path: "/pair",
        element: <PairPage />,
        handle: {
          title: "Pair",
        },
      },
      {
        element: <AuthGuard />,
        children: [
          {
            element: <DashboardLayout />,
            children: [
              {
                path: "/",
                element: <DashboardPage />,
                handle: {
                  title: "Dashboard",
                },
              },
              {
                path: "/projects",
                element: <ProjectsPage />,
                handle: {
                  title: "Projects",
                },
              },
              {
                path: "/dev-servers",
                element: <DevServersPage />,
                handle: {
                  title: "Dev Servers",
                },
              },
              {
                path: "/workflows",
                element: <WorkflowsPage />,
                handle: {
                  title: "Workflows",
                },
              },
              {
                path: "/workflows/new",
                element: <WorkflowEditorPage />,
                handle: {
                  title: "New Workflow",
                },
              },
              {
                path: "/workflows/:workflowId",
                element: <WorkflowEditorPage />,
                handle: {
                  title: "Edit Workflow",
                },
              },
              {
                path: "/dev-servers/:serverId/logs",
                element: <DevServerLogsPage />,
                handle: {
                  title: "Server Logs",
                },
              },
              {
                path: "/ai",
                element: <AiPage />,
                handle: {
                  title: "AI",
                },
              },
              {
                path: "/ai/skills",
                element: <SkillsPage />,
                handle: {
                  title: "Skills",
                },
              },
              {
                path: "/ai/agents",
                element: <AgentsPage />,
                handle: {
                  title: "Subagents",
                },
              },
              {
                path: "/ai/workflows",
                element: <AiWorkflowsPage />,
                handle: {
                  title: "AI workflows",
                },
              },
              {
                path: "/ai/mcp",
                element: <McpServersPage />,
                handle: {
                  title: "MCP servers",
                },
              },
              {
                path: "/ai/skills/:skillId",
                element: <SkillPage />,
                handle: {
                  title: "Skill",
                },
              },
              {
                path: "/ai/agents/:agentId",
                element: <AgentPage />,
                handle: {
                  title: "Subagent",
                },
              },
              {
                path: "/git-accounts",
                element: <GitAccountsPage />,
                handle: {
                  title: "Git Accounts",
                },
              },
            ],
          },
          {
            path: "/projects/:projectId",
            element: <ProjectLayout />,
            handle: {
              title: "Project",
            },
            children: [
              {
                index: true,
                element: <ProjectPage />,
              },
              {
                path: "git",
                handle: {
                  title: "Git",
                },
                children: [
                  {
                    index: true,
                    element: <GitPage />,
                  },
                  {
                    path: "changes",
                    element: <GitChangesPage />,
                    handle: {
                      title: "Git Changes",
                    },
                  },
                  {
                    path: "history",
                    element: <GitHistoryPage />,
                    handle: {
                      title: "Git History",
                    },
                  },
                ],
              },
              {
                path: "code/*",
                lazy: async () => ({ Component: (await import("./pages/code")).default }),
                handle: {
                  title: "Code",
                },
              },
              {
                path: "ai",
                handle: {
                  title: "AI",
                },
                children: [
                  {
                    index: true,
                    element: <ProjectAiPage />,
                  },
                  {
                    path: "skills",
                    element: <ProjectSkillsPage />,
                    handle: {
                      title: "Skills",
                    },
                  },
                  {
                    path: "agents",
                    element: <AgentsPage />,
                    handle: {
                      title: "Subagents",
                    },
                  },
                  {
                    path: "workflows",
                    element: <AiWorkflowsPage />,
                    handle: {
                      title: "AI workflows",
                    },
                  },
                  {
                    path: "mcp",
                    element: <McpServersPage />,
                    handle: {
                      title: "MCP servers",
                    },
                  },
                  {
                    path: "permissions",
                    element: <ProjectPermissionsPage />,
                    handle: {
                      title: "AI permissions",
                    },
                  },
                  {
                    path: "terminal",
                    element: <ProjectTerminalPage />,
                    handle: {
                      title: "AI terminal",
                    },
                  },
                  {
                    path: "skills/:skillId",
                    element: <SkillPage />,
                    handle: {
                      title: "Skill",
                    },
                  },
                  {
                    path: "agents/:agentId",
                    element: <AgentPage />,
                    handle: {
                      title: "Subagent",
                    },
                  },
                ],
              },
              {
                path: "todos",
                element: <TodosPage />,
                handle: {
                  title: "Todos",
                },
              },
              {
                path: "dev-servers",
                element: <ProjectDevServersPage />,
                handle: {
                  title: "Dev Servers",
                },
              },
              {
                path: "dev-servers/:serverId/logs",
                element: <DevServerLogsPage />,
                handle: {
                  title: "Server Logs",
                },
              },
            ],
          },
        ],
      },
      {
        path: "*",
        element: <NotFound />,
        handle: {
          title: "Not Found",
        },
      },
    ],
  },
]);
