import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { highlightLines, type TCodeToken } from "@/utils/highlighter";
import { useHighlightedLines } from "./use-highlighted-lines";

vi.mock("@/utils/highlighter", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/utils/highlighter")>()),
  highlightLines: vi.fn(),
}));

const colored = (text: string): TCodeToken[][] => [[{ content: text, style: { color: "red" } }]];

beforeEach(() => {
  vi.mocked(highlightLines).mockReset();
});

describe("useHighlightedLines", () => {
  it("shows plain lines, then the highlighted ones", async () => {
    vi.mocked(highlightLines).mockResolvedValue(colored("x"));

    const { result } = renderHook(() => useHighlightedLines("x", "a.ts"));

    expect(result.current).toEqual([[{ content: "x" }]]);
    await waitFor(() => expect(result.current).toEqual(colored("x")));
  });

  it("keeps plain lines for an unknown language", () => {
    const { result } = renderHook(() => useHighlightedLines("x", "notes.unknownext"));

    expect(result.current).toEqual([[{ content: "x" }]]);
    expect(highlightLines).not.toHaveBeenCalled();
  });

  it("skips highlighting for very large files", () => {
    renderHook(() => useHighlightedLines("x\n".repeat(5_001), "a.ts"));

    expect(highlightLines).not.toHaveBeenCalled();
  });

  it("never shows colors from an older text", async () => {
    let finishOld: (lines: TCodeToken[][]) => void = () => {};
    vi.mocked(highlightLines)
      .mockReturnValueOnce(new Promise((resolve) => (finishOld = resolve)))
      .mockResolvedValueOnce(colored("new"));

    const { result, rerender } = renderHook(({ text }) => useHighlightedLines(text, "a.ts"), {
      initialProps: { text: "old" },
    });
    rerender({ text: "new" });
    await waitFor(() => expect(result.current).toEqual(colored("new")));

    finishOld(colored("old"));
    await Promise.resolve();

    expect(result.current).toEqual(colored("new"));
  });

  it("stays on plain lines when highlighting fails", async () => {
    vi.mocked(highlightLines).mockRejectedValue(new Error("grammar failed"));

    const { result } = renderHook(() => useHighlightedLines("x", "a.ts"));
    await Promise.resolve();

    expect(result.current).toEqual([[{ content: "x" }]]);
  });
});
