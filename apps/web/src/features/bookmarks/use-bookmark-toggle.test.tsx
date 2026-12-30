import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TBookmark } from "@deveye/shared";
import { toast } from "@/components/ui/toast";
import { useCreateBookmark, useDeleteBookmark, useGetProjectBookmarks, useUpdateBookmark } from "@/services/bookmarks";
import { useBookmarkToggle } from "./use-bookmark-toggle";

vi.mock("@/components/ui/toast", () => ({ toast: { add: vi.fn() } }));
vi.mock("@/services/bookmarks", () => ({
  useGetProjectBookmarks: vi.fn(),
  useCreateBookmark: vi.fn(),
  useDeleteBookmark: vi.fn(),
  useUpdateBookmark: vi.fn(),
}));

const createBookmark = vi.fn();
const deleteBookmark = vi.fn();

const lineBookmark = {
  id: 1,
  projectId: 4,
  path: "src/app.ts",
  startLine: 3,
  endLine: 7,
  note: "check this",
} as TBookmark;

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useGetProjectBookmarks).mockReturnValue({ data: [lineBookmark], isPending: false } as never);
  vi.mocked(useCreateBookmark).mockReturnValue({ mutate: createBookmark, isPending: false } as never);
  vi.mocked(useDeleteBookmark).mockReturnValue({ mutate: deleteBookmark, isPending: false } as never);
  vi.mocked(useUpdateBookmark).mockReturnValue({ mutate: vi.fn(), isPending: false } as never);
});

function renderToggle() {
  return renderHook(() => useBookmarkToggle("4")).result;
}

function lastToastAction() {
  const [toastOptions] = vi.mocked(toast.add).mock.lastCall ?? [];

  return toastOptions?.actionProps as { onClick: () => void };
}

describe("useBookmarkToggle", () => {
  it("finds a bookmark by path and lines", () => {
    const bookmarks = renderToggle();

    expect(bookmarks.current.find("src/app.ts", { start: 3, end: 7 })).toBe(lineBookmark);
    expect(bookmarks.current.find("src/app.ts", null)).toBeUndefined();
  });

  it("adds a bookmark that does not exist yet", () => {
    const bookmarks = renderToggle();

    act(() => bookmarks.current.toggle("src/other.ts", { start: 1, end: 2 }));

    expect(createBookmark).toHaveBeenCalledWith(
      { path: "src/other.ts", startLine: 1, endLine: 2, note: null },
      expect.anything(),
    );
  });

  it("removes an existing bookmark", () => {
    const bookmarks = renderToggle();

    act(() => bookmarks.current.toggle("src/app.ts", { start: 3, end: 7 }));

    expect(deleteBookmark).toHaveBeenCalledWith(lineBookmark, expect.anything());
    expect(createBookmark).not.toHaveBeenCalled();
  });

  it("removes a bookmark that starts on the same line, even if it ends elsewhere", () => {
    const bookmarks = renderToggle();

    act(() => bookmarks.current.toggle("src/app.ts", { start: 3, end: 3 }));

    expect(deleteBookmark).toHaveBeenCalledWith(lineBookmark, expect.anything());
  });

  it("puts a removed bookmark back with its note on undo", () => {
    deleteBookmark.mockImplementation((_bookmark, options) => options.onSuccess());
    const bookmarks = renderToggle();

    act(() => bookmarks.current.toggle("src/app.ts", { start: 3, end: 7 }));
    act(() => lastToastAction().onClick());

    expect(createBookmark).toHaveBeenCalledWith(
      { path: "src/app.ts", startLine: 3, endLine: 7, note: "check this" },
      expect.anything(),
    );
  });

  it("offers to add a note to a new bookmark", () => {
    createBookmark.mockImplementation((_payload, options) => options.onSuccess(lineBookmark));
    const bookmarks = renderToggle();

    act(() => bookmarks.current.toggle("src/other.ts", null));

    expect(bookmarks.current.noteDialog).toBeFalsy();

    act(() => lastToastAction().onClick());

    expect(bookmarks.current.noteDialog).toBeTruthy();
  });

  it("explains a failed add", () => {
    createBookmark.mockImplementation((_payload, options) => options.onError({ status: 500, message: "" }));
    const bookmarks = renderToggle();

    act(() => bookmarks.current.toggle("src/other.ts", null));

    expect(toast.add).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Couldn't add the bookmark", description: "Please try again." }),
    );
  });
});
