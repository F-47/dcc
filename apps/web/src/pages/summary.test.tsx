import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it, vi } from "vitest";
import type { TProjectSummaryState } from "@deveye/shared";
import { api } from "@/services/api/axios";
import { projectSummaryQuery } from "@/services/projects/project-summary";
import SummaryPage from "./summary";

vi.mock("@/features/projects/summary/mermaid-diagram", () => ({
  default: ({ title }: { title: string }) => <div role="img" aria-label={title} />,
}));
vi.mock("@/hooks/use-ai-choice", () => ({
  useAiChoice: () => ({ choice: { tool: "claude-code", model: null }, isLoaded: true }),
}));
vi.mock("@/services/api/axios", () => ({ api: { post: vi.fn() }, describeApiError: vi.fn() }));

const flow = (name: string) => ({
  name,
  description: `About ${name}`,
  steps: [{ from: "Web", to: "API", message: "Ask", isReply: false }],
});

const state: TProjectSummaryState = {
  generatedAt: "2026-12-17T10:00:00.000Z",
  isGenerating: false,
  error: null,
  summary: {
    overview: "A shop.",
    stack: [],
    run: [],
    architecture: { parts: [], links: [] },
    dataModel: { entities: [], relations: [] },
    flows: [flow("Signing in"), flow("Paying")],
    security: { access: "With a password.", mechanisms: [], trustBoundaries: [], limitations: [] },
    writtenBy: { tool: "claude-code", model: null },
  },
};

function renderPage(search = "", summary = state.summary) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  queryClient.setQueryData(projectSummaryQuery("1").queryKey, { ...state, summary });
  const router = createMemoryRouter([{ path: "/projects/:projectId/summary", element: <SummaryPage /> }], {
    initialEntries: [`/projects/1/summary${search}`],
  });

  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );

  return router;
}

describe("SummaryPage", () => {
  it("keeps the open tab in the URL", async () => {
    const router = renderPage();
    expect(screen.getByText("A shop.")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("tab", { name: "Security" }));

    expect(screen.getByText("With a password.")).toBeInTheDocument();
    expect(router.state.location.search).toBe("?tab=security");
  });

  it("opens the overview for an unknown tab", () => {
    renderPage("?tab=nope");

    expect(screen.getByRole("tab", { name: "Overview" })).toHaveAttribute("aria-selected", "true");
  });

  it("hides the tabs of sections that were left out", () => {
    renderPage("?tab=security", { ...state.summary!, security: undefined });

    expect(screen.queryByRole("tab", { name: "Security" })).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Overview" })).toHaveAttribute("aria-selected", "true");
  });

  it("asks only for the picked sections and shows that prompt", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { data: { ...state, isGenerating: true } } });
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: "Write again" }));
    expect(screen.getByLabelText("Prompt")).toHaveTextContent("security.access");

    await userEvent.click(screen.getByRole("checkbox", { name: /Security/ }));
    expect(screen.getByLabelText("Prompt")).not.toHaveTextContent("security.access");
    await userEvent.click(screen.getByRole("button", { name: "Write summary" }));

    expect(api.post).toHaveBeenCalledWith("/projects/1/summary", {
      tool: "claude-code",
      model: null,
      sections: ["startHere", "setup", "architecture", "dataModel", "flows"],
    });
  });

  it("shows the tokens a summary used", () => {
    const tokens = { input: 1_000, output: 12_000, cacheRead: 200_000, cacheWrite: 37_000 };
    renderPage("", { ...state.summary!, usage: { tokens, costUsd: 0.314 } });

    expect(screen.getByText("250K tokens")).toBeInTheDocument();
    expect(screen.getByText(/38K read/)).toBeInTheDocument();
    expect(screen.getByText(/about \$0\.31/)).toBeInTheDocument();
  });

  it("shows one flow at a time", async () => {
    renderPage("?tab=flows");
    expect(screen.getByRole("img", { name: "Signing in" })).toBeInTheDocument();

    await userEvent.click(screen.getByRole("tab", { name: /Paying/ }));

    expect(screen.getByRole("img", { name: "Paying" })).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: "Signing in" })).not.toBeInTheDocument();
  });
});
