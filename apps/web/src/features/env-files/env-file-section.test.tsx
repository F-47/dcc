import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";
import type { TEnvFile } from "@deveye/shared";
import { useGetEnvValue, useSetEnvValue } from "@/services/projects/env-files";
import EnvFileSection from "./env-file-section";

vi.mock("@/services/projects/env-files", () => ({
  useGetEnvValue: vi.fn(),
  useSetEnvValue: vi.fn(),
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
const save = vi.fn();

beforeEach(() => {
  vi.mocked(useGetEnvValue).mockImplementation(
    (_projectId, _path, _key, enabled) =>
      (enabled ? { isSuccess: true, data: "postgres://secret" } : { isSuccess: false }) as never,
  );
  vi.mocked(useSetEnvValue).mockReturnValue({ mutate: save, isPending: false } as never);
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

it("adds a key that the example has and the file is missing", async () => {
  render(<EnvFileSection projectId="1" file={file} />, { wrapper: MemoryRouter });

  expect(screen.getByText("1 missing", { exact: false })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Add value for API_KEY" }));
  await userEvent.type(screen.getByLabelText("Value of API_KEY"), "abc 123");
  await userEvent.click(screen.getByRole("button", { name: "Save API_KEY" }));

  expect(save).toHaveBeenCalledWith({ path: ".env", key: "API_KEY", value: "abc 123" }, expect.anything());
});

it("links the example file to the code view", () => {
  render(<EnvFileSection projectId="1" file={file} />, { wrapper: MemoryRouter });

  expect(screen.getByRole("link", { name: ".env.example" })).toHaveAttribute("href", "/projects/1/code/.env.example");
});
