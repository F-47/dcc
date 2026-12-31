import type { ComponentType } from "react";
import { createBrowserRouter } from "react-router";
import DashboardLayout from "./components/layouts/dashboard-layout";
import ProjectLayout from "./components/layouts/project-layout";
import RootLayout from "./components/layouts/root-layout";
import AuthGuard from "./pages/auth-guard";
import RouteError from "./pages/error";
import NotFound from "./pages/not-found";
import { signInFromLink } from "./services/auth";

function lazyPage(load: () => Promise<{ default: ComponentType }>) {
  return async () => ({ Component: (await load()).default });
}

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    errorElement: <RouteError />,
    hydrateFallbackElement: <></>,
    handle: {
      title: "DevEye",
    },
    children: [
      {
        path: "/pair",
        loader: signInFromLink,
        lazy: lazyPage(() => import("./pages/pair")),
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
                lazy: lazyPage(() => import("./pages/dashboard")),
                handle: {
                  title: "Dashboard",
                },
              },
              {
                path: "/projects",
                lazy: lazyPage(() => import("./pages/projects")),
                handle: {
                  title: "Projects",
                },
              },
              {
                path: "/stats",
                lazy: lazyPage(() => import("./pages/stats")),
                handle: {
                  title: "Stats",
                },
              },
              {
                path: "/dev-servers",
                lazy: lazyPage(() => import("./pages/dev-servers/dev-servers")),
                handle: {
                  title: "Dev Servers",
                },
              },
              {
                path: "/workflows",
                lazy: lazyPage(() => import("./pages/workflows")),
                handle: {
                  title: "Workflows",
                },
              },
              {
                path: "/workflows/new",
                lazy: lazyPage(() => import("./pages/workflow-editor")),
                handle: {
                  title: "New Workflow",
                },
              },
              {
                path: "/workflows/:workflowId",
                lazy: lazyPage(() => import("./pages/workflow-editor")),
                handle: {
                  title: "Edit Workflow",
                },
              },
              {
                path: "/dev-servers/:serverId/logs",
                lazy: lazyPage(() => import("./pages/dev-servers/dev-server-logs")),
                handle: {
                  title: "Server Logs",
                },
              },
              {
                path: "/ai",
                lazy: lazyPage(() => import("./pages/ai/overview")),
                handle: {
                  title: "AI",
                },
              },
              {
                path: "/ai/skills",
                lazy: lazyPage(() => import("./pages/ai/skills")),
                handle: {
                  title: "Skills",
                },
              },
              {
                path: "/ai/subagents",
                lazy: lazyPage(() => import("./pages/ai/subagents")),
                handle: {
                  title: "Subagents",
                },
              },
              {
                path: "/ai/workflows",
                lazy: lazyPage(() => import("./pages/ai/ai-workflows")),
                handle: {
                  title: "AI workflows",
                },
              },
              {
                path: "/ai/mcp",
                lazy: lazyPage(() => import("./pages/ai/mcp-servers")),
                handle: {
                  title: "MCP servers",
                },
              },
              {
                path: "/ai/skills/:skillId",
                lazy: lazyPage(() => import("./pages/ai/skill")),
                handle: {
                  title: "Skill",
                },
              },
              {
                path: "/ai/subagents/:subagentId",
                lazy: lazyPage(() => import("./pages/ai/subagent")),
                handle: {
                  title: "Subagent",
                },
              },
              {
                path: "/git-accounts",
                lazy: lazyPage(() => import("./pages/git/git-accounts")),
                handle: {
                  title: "Git Accounts",
                },
              },
              {
                path: "/ssh",
                lazy: lazyPage(() => import("./pages/ssh")),
                handle: {
                  title: "SSH Servers",
                },
              },
              {
                path: "/aliases",
                lazy: lazyPage(() => import("./pages/aliases")),
                handle: {
                  title: "Commands",
                },
              },
              {
                path: "/mods/:modId",
                lazy: lazyPage(() => import("./pages/mod")),
                handle: {
                  title: "Mod",
                },
              },
              {
                path: "/settings",
                lazy: lazyPage(() => import("./pages/settings")),
                handle: {
                  title: "Settings",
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
                lazy: lazyPage(() => import("./pages/project")),
              },
              {
                path: "summary",
                lazy: lazyPage(() => import("./pages/summary")),
                handle: {
                  title: "Summary",
                },
              },
              {
                path: "git",
                handle: {
                  title: "Git",
                },
                children: [
                  {
                    index: true,
                    lazy: lazyPage(() => import("./pages/git/overview")),
                  },
                  {
                    path: "changes",
                    lazy: lazyPage(() => import("./pages/git/git-changes")),
                    handle: {
                      title: "Git Changes",
                    },
                  },
                  {
                    path: "history",
                    lazy: lazyPage(() => import("./pages/git/git-history")),
                    handle: {
                      title: "Git History",
                    },
                  },
                ],
              },
              {
                path: "code/*",
                lazy: lazyPage(() => import("./pages/code")),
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
                    lazy: lazyPage(() => import("./pages/ai/project-ai")),
                  },
                  {
                    path: "skills",
                    lazy: lazyPage(() => import("./pages/ai/project-skills")),
                    handle: {
                      title: "Skills",
                    },
                  },
                  {
                    path: "subagents",
                    lazy: lazyPage(() => import("./pages/ai/subagents")),
                    handle: {
                      title: "Subagents",
                    },
                  },
                  {
                    path: "workflows",
                    lazy: lazyPage(() => import("./pages/ai/ai-workflows")),
                    handle: {
                      title: "AI workflows",
                    },
                  },
                  {
                    path: "mcp",
                    lazy: lazyPage(() => import("./pages/ai/mcp-servers")),
                    handle: {
                      title: "MCP servers",
                    },
                  },
                  {
                    path: "permissions",
                    lazy: lazyPage(() => import("./pages/ai/project-permissions")),
                    handle: {
                      title: "AI permissions",
                    },
                  },
                  {
                    path: "skills/:skillId",
                    lazy: lazyPage(() => import("./pages/ai/skill")),
                    handle: {
                      title: "Skill",
                    },
                  },
                  {
                    path: "subagents/:subagentId",
                    lazy: lazyPage(() => import("./pages/ai/subagent")),
                    handle: {
                      title: "Subagent",
                    },
                  },
                ],
              },
              {
                path: "todos",
                lazy: lazyPage(() => import("./pages/todos")),
                handle: {
                  title: "Todos",
                },
              },
              {
                path: "mods/:modId",
                lazy: lazyPage(() => import("./pages/mod")),
                handle: {
                  title: "Mod",
                },
              },
              {
                path: "environment",
                lazy: lazyPage(() => import("./pages/environment")),
                handle: {
                  title: "Environment",
                },
              },
              {
                path: "tests",
                lazy: lazyPage(() => import("./pages/tests")),
                handle: {
                  title: "Tests",
                },
              },
              {
                path: "dev-servers",
                lazy: lazyPage(() => import("./pages/dev-servers/project-dev-servers")),
                handle: {
                  title: "Dev Servers",
                },
              },
              {
                path: "dev-servers/:serverId/logs",
                lazy: lazyPage(() => import("./pages/dev-servers/dev-server-logs")),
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
