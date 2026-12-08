import { createBrowserRouter } from "react-router";
import DashboardLayout from "./components/layouts/dashboard-layout";
import ProjectLayout from "./components/layouts/project-layout";
import RootLayout from "./components/layouts/root-layout";
import AuthGuard from "./pages/auth-guard";
import DashboardPage from "./pages/dashboard";
import DevServerLogsPage from "./pages/dev-server-logs";
import DevServersPage from "./pages/dev-servers";
import RouteError from "./pages/error";
import GitPage from "./pages/git";
import GitAccountsPage from "./pages/git-accounts";
import GitChangesPage from "./pages/git-changes";
import GitHistoryPage from "./pages/git-history";
import NotFound from "./pages/not-found";
import PairPage from "./pages/pair";
import ProjectPage from "./pages/project";
import ProjectDevServersPage from "./pages/project-dev-servers";
import ProjectsPage from "./pages/projects";
import TodosPage from "./pages/todos";
import AiPage from "./pages/ai";
import ProjectAiPage from "./pages/project-ai";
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
                element: <ProjectAiPage />,
                handle: {
                  title: "AI",
                },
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
