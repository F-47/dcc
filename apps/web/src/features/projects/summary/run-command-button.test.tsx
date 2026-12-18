import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";
import { useStartDevServer } from "@/services/dev-servers/dev-servers";
import RunCommandButton from "./run-command-button";

vi.mock("@/services/dev-servers/dev-servers", () => ({ useStartDevServer: vi.fn() }));

const start = vi.fn();

beforeEach(() => {
  start.mockReset();
  vi.mocked(useStartDevServer).mockReturnValue({ mutate: start, isPending: false } as never);
});

it("runs the command only after it is confirmed", async () => {
  render(<RunCommandButton projectId="1" command="pnpm dev" />, { wrapper: MemoryRouter });

  await userEvent.click(screen.getByRole("button", { name: "Run pnpm dev" }));
  expect(start).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "Run" }));

  expect(start).toHaveBeenCalledWith({ workspacePath: ".", command: "pnpm dev" }, expect.anything());
});

it("offers no button for a command that spans lines", () => {
  render(<RunCommandButton projectId="1" command={"pnpm install\npnpm dev"} />, { wrapper: MemoryRouter });

  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});
