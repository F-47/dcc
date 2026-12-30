import { render } from "@testing-library/react";
import { createMemoryRouter, Outlet, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it } from "vitest";
import { usePageTitle } from "./use-page-title";

function Layout() {
  usePageTitle();

  return <Outlet />;
}

function renderAt(path: string) {
  const router = createMemoryRouter(
    [
      {
        element: <Layout />,
        children: [
          { path: "/", element: null },
          {
            path: "/projects",
            handle: { title: "Projects" },
            children: [
              { index: true, element: null },
              { path: ":id", handle: { title: "Project" }, element: null },
              { path: ":id/settings", element: null },
            ],
          },
        ],
      },
    ],
    { initialEntries: [path] },
  );

  render(<RouterProvider router={router} />);
}

beforeEach(() => {
  document.title = "";
});

describe("usePageTitle", () => {
  it("shows only the app name without a route title", () => {
    renderAt("/");

    expect(document.title).toBe("DevEye");
  });

  it("uses the route's title", () => {
    renderAt("/projects");

    expect(document.title).toBe("Projects | DevEye");
  });

  it("prefers the deepest route's title", () => {
    renderAt("/projects/7");

    expect(document.title).toBe("Project | DevEye");
  });

  it("falls back to a parent's title", () => {
    renderAt("/projects/7/settings");

    expect(document.title).toBe("Projects | DevEye");
  });
});
