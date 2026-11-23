import { createBrowserRouter } from "react-router";
import DashboardLayout from "./components/layouts/dashboard-layout";
import ProjectLayout from "./components/layouts/project-layout";
import RootLayout from "./components/layouts/root-layout";
import AuthGuard from "./pages/auth/auth-guard";
import RouteError from "./pages/error";
import NotFound from "./pages/not-found";
import Dashboard from "./pages/protected/dashboard/dashboard";
import DevServers from "./pages/protected/dev-servers/dev-servers";
import DevServerLogs from "./pages/protected/projects/dev-server-logs/dev-server-logs";
import ProjectsDevServers from "./pages/protected/projects/dev-servers/dev-servers";
import GitChanges from "./pages/protected/projects/git-changes/git-changes";
import GitHistory from "./pages/protected/projects/git-history/git-history";
import Git from "./pages/protected/projects/git/git";
import Projects from "./pages/protected/projects/projects";
import SingleProject from "./pages/protected/projects/single-project";
import Todos from "./pages/protected/todos/todos";
import PairPage from "./pages/public/pair";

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
                element: <Dashboard />,
                handle: {
                  title: "Dashboard",
                },
              },
              {
                path: "/projects",
                element: <Projects />,
                handle: {
                  title: "Projects",
                },
              },
              {
                path: "/dev-servers",
                element: <DevServers />,
                handle: {
                  title: "Dev Servers",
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
                element: <SingleProject />,
              },
              {
                path: "git",
                handle: {
                  title: "Git",
                },
                children: [
                  {
                    index: true,
                    element: <Git />,
                  },
                  {
                    path: "changes",
                    element: <GitChanges />,
                    handle: {
                      title: "Git Changes",
                    },
                  },
                  {
                    path: "history",
                    element: <GitHistory />,
                    handle: {
                      title: "Git History",
                    },
                  },
                ],
              },
              {
                path: "todos",
                element: <Todos />,
                handle: {
                  title: "Todos",
                },
              },
              {
                path: "dev-servers",
                element: <ProjectsDevServers />,
                handle: {
                  title: "Dev Servers",
                },
              },
              {
                path: "dev-servers/:serverId/logs",
                element: <DevServerLogs />,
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
