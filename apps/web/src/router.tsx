import { createBrowserRouter } from "react-router";
import { AuthGuard } from "./pages/auth/auth-guard";
import Dashboard from "./pages/protected/dashboard/dashboard";
import { PairPage } from "./pages/public/pair";
import RouteError from "./pages/error";
import NotFound from "./pages/not-found";

export const router = createBrowserRouter([
  {
    // element: <RootLayout />,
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
            path: "/",
            element: <Dashboard />,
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
