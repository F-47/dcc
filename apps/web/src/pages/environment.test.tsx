import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router";
import { expect, it, vi } from "vitest";
import type { TEnvFile } from "@deveye/shared";
import { getEnvFileText, useGetEnvFiles } from "@/services/projects/env-files";
import { copyText } from "@/utils/clipboard";
import EnvironmentPage from "./environment";

vi.mock("@/features/env-files/env-file-section", () => ({ default: () => null }));
vi.mock("@/utils/clipboard", () => ({ copyText: vi.fn() }));
vi.mock("@/services/projects/env-files", () => ({
  getEnvFileText: vi.fn(),
  useGetEnvFiles: vi.fn(),
}));

const files: TEnvFile[] = [
  { path: "apps/agent/.env", examplePath: null, keys: [{ key: "DATABASE_URL", isEmpty: false }], missingKeys: [] },
  { path: "apps/web/.env", examplePath: null, keys: [{ key: "VITE_API_URL", isEmpty: false }], missingKeys: [] },
];

it("copies every .env file under a line naming it", async () => {
  vi.mocked(useGetEnvFiles).mockReturnValue({ data: files } as never);
  vi.mocked(getEnvFileText).mockImplementation(async (_projectId, path) =>
    path === "apps/agent/.env" ? "DATABASE_URL=file:dev.db\n" : "VITE_API_URL=http://localhost:3000",
  );
  render(
    <MemoryRouter initialEntries={["/projects/1/environment"]}>
      <Routes>
        <Route path="/projects/:projectId/environment" element={<EnvironmentPage />} />
      </Routes>
    </MemoryRouter>,
  );

  await userEvent.click(screen.getByRole("button", { name: "Copy all" }));

  expect(copyText).toHaveBeenCalledWith(
    "# apps/agent/.env\nDATABASE_URL=file:dev.db\n\n# apps/web/.env\nVITE_API_URL=http://localhost:3000\n",
    "Copied all .env files",
  );
});
