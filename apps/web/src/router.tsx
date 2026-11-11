import { createBrowserRouter } from "react-router";
import { AuthGuard } from "./pages/auth/auth-guard";
import RouteError from "./pages/error";
import NotFound from "./pages/not-found";
import Dashboard from "./pages/protected/dashboard/dashboard";
import Projects from "./pages/protected/projects/projects";
import SingleProject from "./pages/protected/projects/single-project";
import Git from "./pages/protected/git/git";
import GitHistroy from "./pages/protected/git-history/git-histroy";
import { PairPage } from "./pages/public/pair";
import DashboardLayout from "./components/layouts/dashboard-layout";
import ProjectLayout from "./components/layouts/project-layout";

export const router = createBrowserRouter([
  {
    errorElement: <RouteError />,
    children: [
      {
        path: "/pair",
        element: <PairPage />,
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
              },
              {
                path: "/projects",
                element: <Projects />,
              },
            ],
          },
          {
            path: "/projects/:projectId",
            element: <ProjectLayout />,
            children: [
              {
                index: true,
                element: <SingleProject />,
              },
              {
                path: "git",
                children: [
                  {
                    index: true,
                    element: <Git />,
                  },
                  {
                    path: "history",
                    element: <GitHistroy />,
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        path: "*",
        element: <NotFound />,
      },
    ],
  },
]);
