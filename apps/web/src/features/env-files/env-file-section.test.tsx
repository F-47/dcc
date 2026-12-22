import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";
import type { TEnvFile } from "@dcc/shared";
import { useGetEnvValue } from "@/services/projects/env-files";
import EnvFileSection from "./env-file-section";

vi.mock("@/services/projects/env-files", () => ({
  useGetEnvValue: vi.fn(),
}));

const file: TEnvFile = {
  path: ".env",
  examplePath: ".env.example",
  keys: [
    { key: "DB_URL", isEmpty: false },
    { key: "EMPTY", isEmpty: true },
  ],
  missingKeys: ["API_KEY"],
};

beforeEach(() => {
  vi.mocked(useGetEnvValue).mockImplementation(
    (_projectId, _path, _key, enabled) =>
      (enabled ? { isSuccess: true, data: "postgres://secret" } : { isSuccess: false }) as never,
  );
});

it("keeps values hidden until one is shown", async () => {
  render(<EnvFileSection projectId="1" file={file} />, { wrapper: MemoryRouter });

  expect(screen.queryByText("postgres://secret")).not.toBeInTheDocument();
  expect(useGetEnvValue).not.toHaveBeenCalledWith("1", ".env", "DB_URL", true);

  await userEvent.click(screen.getByRole("button", { name: "Show DB_URL" }));
  expect(screen.getByText("postgres://secret")).toBeInTheDocument();

  await userEvent.click(screen.getByRole("button", { name: "Hide DB_URL" }));
  expect(screen.queryByText("postgres://secret")).not.toBeInTheDocument();
});

it("links the example file to the code view", () => {
  render(<EnvFileSection projectId="1" file={file} />, { wrapper: MemoryRouter });

  expect(screen.getByRole("link", { name: ".env.example" })).toHaveAttribute("href", "/projects/1/code/.env.example");
});
