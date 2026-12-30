import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TGetProject } from "@deveye/shared";
import { toast } from "@/components/ui/toast";
import { selectProjectFolder, useCreateProject, useUpdateProject } from "@/services/projects/projects";
import ProjectForm from "./project-form";

vi.mock("@/components/ui/toast", () => ({ toast: { add: vi.fn() } }));
vi.mock("@/services/projects/projects", () => ({
  useCreateProject: vi.fn(),
  useUpdateProject: vi.fn(),
  useGetProjectGroups: () => ({ data: [] }),
  selectProjectFolder: vi.fn(),
}));

const createProject = vi.fn();
const updateProject = vi.fn();
const setIsOpen = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useCreateProject).mockReturnValue({ mutate: createProject, isPending: false } as never);
  vi.mocked(useUpdateProject).mockReturnValue({ mutate: updateProject, isPending: false } as never);
});

describe("ProjectForm when creating", () => {
  it("sends the name and path", async () => {
    render(<ProjectForm setIsOpen={setIsOpen} />);

    await userEvent.type(screen.getByLabelText("Project name"), "deveye");
    await userEvent.type(screen.getByLabelText("Project path"), "C:\\code\\deveye");
    await userEvent.click(screen.getByRole("button", { name: "Create project" }));

    expect(createProject).toHaveBeenCalledWith(
      { name: "deveye", path: "C:\\code\\deveye", group: "" },
      expect.anything(),
    );
  });

  it("shows what is missing", async () => {
    render(<ProjectForm setIsOpen={setIsOpen} />);

    await userEvent.click(screen.getByRole("button", { name: "Create project" }));

    expect(await screen.findByText("Path is required")).toBeInTheDocument();
    expect(screen.getByText("Project name must be at least 2 characters long")).toBeInTheDocument();
    expect(createProject).not.toHaveBeenCalled();
  });

  it("closes and confirms after saving", async () => {
    createProject.mockImplementation((_payload, options) => options.onSuccess());
    render(<ProjectForm setIsOpen={setIsOpen} />);

    await userEvent.type(screen.getByLabelText("Project name"), "deveye");
    await userEvent.type(screen.getByLabelText("Project path"), "/code/deveye");
    await userEvent.click(screen.getByRole("button", { name: "Create project" }));

    expect(setIsOpen).toHaveBeenCalledWith(false);
    expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: "Project created", type: "success" }));
  });
});

describe("ProjectForm when editing", () => {
  const project = { id: 3, name: "deveye", path: "/code/deveye" } as TGetProject;

  it("fills in the project and updates it", async () => {
    render(<ProjectForm project={project} setIsOpen={setIsOpen} />);

    expect(screen.getByLabelText("Project name")).toHaveValue("deveye");

    await userEvent.type(screen.getByLabelText("Project name"), "-web");
    await userEvent.click(screen.getByRole("button", { name: "Update project" }));

    expect(useUpdateProject).toHaveBeenCalledWith("3");
    expect(updateProject).toHaveBeenCalledWith(
      { name: "deveye-web", path: "/code/deveye", group: "" },
      expect.anything(),
    );
    expect(createProject).not.toHaveBeenCalled();
  });

  it("disables saving while the parent is busy", () => {
    render(<ProjectForm project={project} isPending setIsOpen={setIsOpen} />);

    expect(screen.getByRole("button", { name: "Updating..." })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Browse" })).toBeDisabled();
  });
});

describe("ProjectForm folder picker", () => {
  it("fills the path and names the project after the folder", async () => {
    vi.mocked(selectProjectFolder).mockResolvedValue("C:\\code\\office-manager");
    render(<ProjectForm setIsOpen={setIsOpen} />);

    await userEvent.click(screen.getByRole("button", { name: "Browse" }));

    expect(screen.getByLabelText("Project path")).toHaveValue("C:\\code\\office-manager");
    expect(screen.getByLabelText("Project name")).toHaveValue("office-manager");
  });

  it("changes nothing when the picker is cancelled", async () => {
    vi.mocked(selectProjectFolder).mockResolvedValue(null);
    render(<ProjectForm setIsOpen={setIsOpen} />);

    await userEvent.type(screen.getByLabelText("Project name"), "kept");
    await userEvent.click(screen.getByRole("button", { name: "Browse" }));

    expect(screen.getByLabelText("Project name")).toHaveValue("kept");
    expect(screen.getByLabelText("Project path")).toHaveValue("");
  });

  it("tells the user when the picker fails", async () => {
    vi.mocked(selectProjectFolder).mockRejectedValue({ status: 500, message: "No display" });
    render(<ProjectForm setIsOpen={setIsOpen} />);

    await userEvent.click(screen.getByRole("button", { name: "Browse" }));

    expect(toast.add).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Folder selection failed", description: "No display", type: "error" }),
    );
    expect(screen.getByRole("button", { name: "Browse" })).toBeEnabled();
  });

  it("stops the picker when the form closes", async () => {
    let signal: AbortSignal | undefined;
    vi.mocked(selectProjectFolder).mockImplementation((pickerSignal) => {
      signal = pickerSignal;
      return new Promise(() => {});
    });
    const { unmount } = render(<ProjectForm setIsOpen={setIsOpen} />);

    await userEvent.click(screen.getByRole("button", { name: "Browse" }));
    expect(screen.getByRole("button", { name: "Opening..." })).toBeDisabled();

    unmount();

    expect(signal?.aborted).toBe(true);
  });
});
