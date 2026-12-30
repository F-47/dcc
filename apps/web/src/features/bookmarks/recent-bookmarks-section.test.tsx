import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TBookmark } from "@deveye/shared";
import { useGetRecentBookmarks } from "@/services/bookmarks";
import RecentBookmarksSection from "./recent-bookmarks-section";

vi.mock("@/services/bookmarks", () => ({ useGetRecentBookmarks: vi.fn() }));
vi.mock("./bookmark-list", () => ({
  default: ({ bookmarks }: { bookmarks: TBookmark[] }) => <p>{bookmarks.length} bookmarks shown</p>,
}));

const refetch = vi.fn();
const bookmarks = (count: number) => Array.from({ length: count }, (_, id) => ({ id }) as TBookmark);

function mockBookmarks(total: number) {
  vi.mocked(useGetRecentBookmarks).mockImplementation(
    (limit) =>
      ({
        data: { items: bookmarks(Math.min(limit, total)), total },
        isPending: false,
        isError: false,
        error: null,
        refetch,
      }) as never,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("RecentBookmarksSection", () => {
  it("explains how to add bookmarks when there are none", () => {
    mockBookmarks(0);
    render(<RecentBookmarksSection />);

    expect(screen.getByText(/Star a file or a few lines/)).toBeInTheDocument();
  });

  it("shows the five most recent and offers the rest", () => {
    mockBookmarks(8);
    render(<RecentBookmarksSection />);

    expect(useGetRecentBookmarks).toHaveBeenLastCalledWith(5);
    expect(screen.getByText("5 bookmarks shown")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Show 3 more" })).toBeInTheDocument();
  });

  it("shows all, then fewer again", async () => {
    mockBookmarks(8);
    render(<RecentBookmarksSection />);

    await userEvent.click(screen.getByRole("button", { name: "Show 3 more" }));

    expect(useGetRecentBookmarks).toHaveBeenLastCalledWith(50);
    expect(screen.getByText("8 bookmarks shown")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Show fewer" }));

    expect(screen.getByText("5 bookmarks shown")).toBeInTheDocument();
  });

  it("says when even the full list is cut short", async () => {
    mockBookmarks(70);
    render(<RecentBookmarksSection />);

    await userEvent.click(screen.getByRole("button", { name: "Show 65 more" }));

    expect(screen.getByText("Showing the 50 most recent of 70")).toBeInTheDocument();
  });

  it("shows the error and retries", async () => {
    vi.mocked(useGetRecentBookmarks).mockReturnValue({
      data: undefined,
      isPending: false,
      isError: true,
      error: { status: 500, message: "" },
      refetch,
    } as never);
    render(<RecentBookmarksSection />);

    expect(screen.getByText("Couldn't load your bookmarks.")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(refetch).toHaveBeenCalledOnce();
  });
});
