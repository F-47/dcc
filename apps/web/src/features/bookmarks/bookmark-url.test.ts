import { describe, expect, it } from "vitest";
import type { TBookmark } from "@deveye/shared";
import { bookmarkRange, bookmarkUrl, describeLines, isSameTarget } from "./bookmark-url";

function createBookmark(overrides: Partial<TBookmark> = {}): TBookmark {
  return {
    id: 1,
    projectId: 4,
    projectName: "deveye",
    path: "src/app.ts",
    startLine: null,
    endLine: null,
    note: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    isMissing: false,
    ...overrides,
  };
}

describe("bookmarkRange", () => {
  it("is null for a whole-file bookmark", () => {
    expect(bookmarkRange({ startLine: null, endLine: null })).toBeNull();
  });

  it("reads the line range", () => {
    expect(bookmarkRange({ startLine: 3, endLine: 7 })).toEqual({ start: 3, end: 7 });
  });
});

describe("bookmarkUrl", () => {
  it("links to the file", () => {
    expect(bookmarkUrl(createBookmark())).toBe("/projects/4/code/src/app.ts");
  });

  it("links to the lines", () => {
    expect(bookmarkUrl(createBookmark({ startLine: 3, endLine: 7 }))).toBe("/projects/4/code/src/app.ts#L3-L7");
  });
});

describe("describeLines", () => {
  it("is null without a range", () => {
    expect(describeLines(null)).toBeNull();
  });

  it("describes one line", () => {
    expect(describeLines({ start: 5, end: 5 })).toBe("line 5");
  });

  it("describes several lines", () => {
    expect(describeLines({ start: 5, end: 9 })).toBe("lines 5–9");
  });
});

describe("isSameTarget", () => {
  const ranged = createBookmark({ startLine: 3, endLine: 7 });

  it("matches the same path and range", () => {
    expect(isSameTarget(ranged, "src/app.ts", { start: 3, end: 7 })).toBe(true);
  });

  it("matches a whole-file bookmark with no range", () => {
    expect(isSameTarget(createBookmark(), "src/app.ts", null)).toBe(true);
  });

  it("does not match another path", () => {
    expect(isSameTarget(ranged, "src/other.ts", { start: 3, end: 7 })).toBe(false);
  });

  it("does not match another range", () => {
    expect(isSameTarget(ranged, "src/app.ts", { start: 3, end: 8 })).toBe(false);
  });

  it("does not match a ranged bookmark against the whole file", () => {
    expect(isSameTarget(ranged, "src/app.ts", null)).toBe(false);
  });
});
