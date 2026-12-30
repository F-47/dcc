import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";
import type { TGetProject } from "@deveye/shared";
import { selectProjectFolder, useDeleteProject, useUpdateProject } from "@/services/projects/projects";
import MissingFolderAlert from "./missing-folder-alert";

vi.mock("@/services/projects/projects", () => ({
  selectProjectFolder: vi.fn(),
  useUpdateProject: vi.fn(),
  useDeleteProject: vi.fn(),
}));

const project = { id: 7, name: "shop", path: "C:/old/shop", folderMissing: true } as TGetProject;
const update = vi.fn();
const remove = vi.fn();

beforeEach(() => {
  vi.mocked(useUpdateProject).mockReturnValue({ mutateAsync: update, isPending: false } as never);
  vi.mocked(useDeleteProject).mockReturnValue({ mutate: remove, isPending: false } as never);
});

function renderAlert() {
  render(
    <MemoryRouter initialEntries={["/projects/7"]}>
      <Routes>
        <Route path="/projects/7" element={<MissingFolderAlert project={project} />} />
        <Route path="/projects" element={<p>Projects list</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

it("moves the project to the folder that is picked", async () => {
  vi.mocked(selectProjectFolder).mockResolvedValue("D:/new/shop");
  renderAlert();

  await userEvent.click(screen.getByRole("button", { name: "Choose new location" }));

  expect(update).toHaveBeenCalledWith({ path: "D:/new/shop" });
});

it("keeps the project as it is when no folder is picked", async () => {
  vi.mocked(selectProjectFolder).mockResolvedValue(null);
  renderAlert();

  await userEvent.click(screen.getByRole("button", { name: "Choose new location" }));

  expect(update).not.toHaveBeenCalled();
});

it("removes the project only after it is confirmed and goes back to the list", async () => {
  remove.mockImplementation((_id: string, { onSuccess }: { onSuccess: () => void }) => onSuccess());
  renderAlert();

  await userEvent.click(screen.getByRole("button", { name: "Remove project" }));
  expect(remove).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "Remove project" }));

  expect(remove).toHaveBeenCalledWith("7", expect.anything());
  expect(await screen.findByText("Projects list")).toBeInTheDocument();
});
