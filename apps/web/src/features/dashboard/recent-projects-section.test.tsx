import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TGetProject } from "@deveye/shared";
import { useGetRecentProjects } from "@/services/projects/projects";
import RecentProjectsSection from "./recent-projects-section";

vi.mock("@/services/projects/projects", () => ({ useGetRecentProjects: vi.fn() }));
vi.mock("./recent-project-row", () => ({
  default: ({ project }: { project: TGetProject }) => <li>{project.name}</li>,
}));

const refetch = vi.fn();

function mockProjects(query: { data?: TGetProject[]; isPending?: boolean; error?: unknown }) {
  vi.mocked(useGetRecentProjects).mockReturnValue({
    data: query.data,
    isPending: query.isPending ?? false,
    isError: Boolean(query.error),
    error: query.error ?? null,
    refetch,
  } as never);
}

function renderSection() {
  render(
    <MemoryRouter>
      <RecentProjectsSection />
    </MemoryRouter>,
  );
}

const projects = (count: number) =>
  Array.from({ length: count }, (_, index) => ({ id: index, name: `project-${index}` }) as TGetProject);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("RecentProjectsSection", () => {
  it("shows a loading state", () => {
    mockProjects({ isPending: true });
    renderSection();

    expect(screen.getByRole("status", { name: "Loading projects" })).toBeInTheDocument();
  });

  it("shows the error and retries", async () => {
    mockProjects({ error: { status: 0, message: "Can't reach the DevEye agent." } });
    renderSection();

    expect(screen.getByText("Can't reach the DevEye agent.")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(refetch).toHaveBeenCalledOnce();
  });

  it("invites the user to add a first project", () => {
    mockProjects({ data: [] });
    renderSection();

    expect(screen.getByText("No projects yet")).toBeInTheDocument();
    expect(screen.getByText("Get started").closest("a")).toHaveAttribute("href", "/projects");
  });

  it("lists at most six projects", () => {
    mockProjects({ data: projects(8) });
    renderSection();

    expect(screen.getAllByRole("listitem")).toHaveLength(6);
    expect(screen.queryByText("project-6")).not.toBeInTheDocument();
  });
});
