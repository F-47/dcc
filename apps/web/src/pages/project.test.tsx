import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import { useScanProject } from "@/services/projects/projects";
import ProjectPage from "./project";

vi.mock("@/features/bookmarks/project-bookmarks-section", () => ({ default: () => null }));
vi.mock("@/features/docker/docker-panel", () => ({ default: () => null }));
vi.mock("@/features/mods/mod-panels", () => ({ default: () => null }));
vi.mock("@/services/projects/projects", () => ({
  useGetProjectById: () => ({
    data: { id: 1, name: "shop", path: "C:/shop", metadata: null, packages: [], appChoices: [] },
  }),
  useScanProject: vi.fn(),
}));

it("scans the project's folder again", async () => {
  const scan = vi.fn();
  vi.mocked(useScanProject).mockReturnValue({ mutate: scan, isPending: false } as never);
  render(<ProjectPage />, { wrapper: MemoryRouter });

  await userEvent.click(screen.getByRole("button", { name: "Scan again" }));

  expect(scan).toHaveBeenCalledOnce();
});
