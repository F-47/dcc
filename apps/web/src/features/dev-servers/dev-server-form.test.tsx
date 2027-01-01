import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TProjectWorkspace } from "@deveye/shared";
import { toast } from "@/components/ui/toast";
import { useStartDevServer } from "@/services/dev-servers/dev-servers";
import { useGetProjectScripts } from "@/services/projects/projects";
import DevServerForm from "./dev-server-form";

vi.mock("@/components/ui/toast", () => ({ toast: { add: vi.fn() } }));
vi.mock("@/services/dev-servers/dev-servers", () => ({ useStartDevServer: vi.fn() }));
vi.mock("@/services/projects/projects", () => ({ useGetProjectScripts: vi.fn() }));

const startServer = vi.fn();
const setIsOpen = vi.fn();

const webWorkspace: TProjectWorkspace = {
  name: "web",
  path: "apps/web",
  packageManager: "pnpm",
  scripts: [
    { name: "dev", command: "vite" },
    { name: "build", command: "vite build" },
  ],
};

function mockScripts(query: { data?: { workspaces: TProjectWorkspace[] }; isLoading?: boolean; error?: unknown }) {
  vi.mocked(useGetProjectScripts).mockReturnValue({
    data: query.data,
    isLoading: query.isLoading ?? false,
    isError: Boolean(query.error),
    error: query.error ?? null,
  } as never);
}

function renderForm() {
  render(<DevServerForm projectId="1" setIsOpen={setIsOpen} />);
}

const startButton = () => screen.getByRole("button", { name: /start server/i });

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useStartDevServer).mockReturnValue({ mutate: startServer, isPending: false } as never);
  mockScripts({ data: { workspaces: [webWorkspace] } });
});

describe("DevServerForm", () => {
  it("starts the first workspace's first script by default", async () => {
    renderForm();

    await userEvent.click(startButton());

    expect(startServer).toHaveBeenCalledWith({ workspacePath: "apps/web", script: "dev" }, expect.anything());
  });

  it("sends the port as a number", async () => {
    renderForm();

    await userEvent.type(screen.getByLabelText(/port/i), "5173");
    await userEvent.click(startButton());

    expect(startServer).toHaveBeenCalledWith(expect.objectContaining({ port: 5173 }), expect.anything());
  });

  it("rejects a port out of range", async () => {
    renderForm();

    await userEvent.type(screen.getByLabelText(/port/i), "70000");
    await userEvent.click(startButton());

    expect(await screen.findByText("Enter a valid port between 1 and 65535")).toBeInTheDocument();
    expect(startServer).not.toHaveBeenCalled();
  });

  it("shows a taken port next to the field instead of a toast", async () => {
    startServer.mockImplementation((_values, options) =>
      options.onError({ status: 409, message: "Port 5173 is already in use" }),
    );
    renderForm();

    await userEvent.type(screen.getByLabelText(/port/i), "5173");
    await userEvent.click(startButton());

    expect(await screen.findByText("Port 5173 is already in use")).toBeInTheDocument();
    expect(toast.add).not.toHaveBeenCalled();
  });

  it("shows other failures in a toast", async () => {
    startServer.mockImplementation((_values, options) => options.onError({ status: 500, message: "spawn failed" }));
    renderForm();

    await userEvent.click(startButton());

    expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ description: "spawn failed", type: "error" }));
    expect(setIsOpen).not.toHaveBeenCalled();
  });

  it("closes and confirms once started", async () => {
    startServer.mockImplementation((_values, options) => options.onSuccess());
    renderForm();

    await userEvent.click(startButton());

    expect(setIsOpen).toHaveBeenCalledWith(false);
    expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ type: "success" }));
  });

  it("explains when the project has no scripts", () => {
    mockScripts({ data: { workspaces: [] } });
    renderForm();

    expect(screen.getByText("No scripts were found in this project.")).toBeInTheDocument();
    expect(startButton()).toHaveAccessibleDescription("This project has no scripts to run");
  });

  it("shows why the scripts could not load", () => {
    mockScripts({ error: { status: 500, message: "package.json is invalid" } });
    renderForm();

    expect(screen.getByText("package.json is invalid")).toBeInTheDocument();
    expect(screen.queryByText("No scripts were found in this project.")).not.toBeInTheDocument();
  });

  it("waits for the scripts before starting", () => {
    mockScripts({ isLoading: true });
    renderForm();

    expect(startButton()).toBeDisabled();
  });
});
