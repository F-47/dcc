import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import { Suspense } from "react";
import { beforeEach, expect, it, vi } from "vitest";
import ArchitectureTab from "./architecture-tab";

const draw = vi.hoisted(() => vi.fn());

vi.mock("mermaid", () => ({ default: { initialize: vi.fn(), render: draw } }));
vi.mock("@/providers/theme-provider", () => ({ useTheme: () => ({ theme: "dark" }) }));

const architecture = {
  parts: [{ name: "Web", kind: "app" as const, group: null, path: "apps/web", role: "Shows the shop." }],
  links: [],
};

async function renderTab() {
  await act(async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Suspense fallback="Drawing">
          <ArchitectureTab architecture={architecture} />
        </Suspense>
      </QueryClientProvider>,
    );
  });
}

beforeEach(() => {
  draw.mockReset();
});

it("shows the parts only once the diagram is drawn", async () => {
  let finish = (_result: { svg: string }) => {};
  draw.mockReturnValue(new Promise((resolve) => (finish = resolve)));
  await renderTab();
  await vi.waitFor(() => expect(draw).toHaveBeenCalled());

  expect(screen.getByText("Drawing")).toBeInTheDocument();
  expect(screen.queryByText("Shows the shop.")).not.toBeInTheDocument();

  await act(async () => finish({ svg: '<svg viewBox="0 0 100 50"></svg>' }));

  expect(await screen.findByRole("img", { name: "Architecture" })).toBeInTheDocument();
  expect(screen.getByText("Shows the shop.")).toBeInTheDocument();
});

it("still shows the parts when the diagram fails", async () => {
  draw.mockRejectedValue(new Error("Bad syntax"));
  await renderTab();

  expect(await screen.findByText("This diagram couldn't be drawn.")).toBeInTheDocument();
  expect(screen.getByText("Shows the shop.")).toBeInTheDocument();
});
