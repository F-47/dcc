import { describe, expect, it } from "vitest";
import { extendLineRange, formatLineRange, parseLineRange, toCodeUrl } from "./code-url";

describe("parseLineRange", () => {
  it("reads a single line", () => {
    expect(parseLineRange("#L12")).toEqual({ start: 12, end: 12 });
  });

  it("reads a range", () => {
    expect(parseLineRange("#L3-L9")).toEqual({ start: 3, end: 9 });
  });

  it("orders a reversed range", () => {
    expect(parseLineRange("#L9-L3")).toEqual({ start: 3, end: 9 });
  });

  it.each(["", "#", "#L", "L12", "#L12-", "#L1-9", "#Lx"])("rejects %j", (hash) => {
    expect(parseLineRange(hash)).toBeNull();
  });
});

describe("formatLineRange", () => {
  it("writes one line without a dash", () => {
    expect(formatLineRange({ start: 5, end: 5 })).toBe("#L5");
  });

  it("writes a range", () => {
    expect(formatLineRange({ start: 5, end: 8 })).toBe("#L5-L8");
  });

  it("round-trips with parseLineRange", () => {
    expect(parseLineRange(formatLineRange({ start: 2, end: 40 }))).toEqual({ start: 2, end: 40 });
  });
});

describe("extendLineRange", () => {
  const range = { start: 10, end: 12 };

  it("starts a new range when not extending", () => {
    expect(extendLineRange(range, 20, false)).toEqual({ start: 20, end: 20 });
  });

  it("starts a new range when there is none yet", () => {
    expect(extendLineRange(null, 20, true)).toEqual({ start: 20, end: 20 });
  });

  it("extends from the range start downwards", () => {
    expect(extendLineRange(range, 20, true)).toEqual({ start: 10, end: 20 });
  });

  it("extends from the range start upwards", () => {
    expect(extendLineRange(range, 4, true)).toEqual({ start: 4, end: 10 });
  });
});

describe("toCodeUrl", () => {
  it("links to a file", () => {
    expect(toCodeUrl(7, "src/main.ts")).toBe("/projects/7/code/src/main.ts");
  });

  it("adds the line range", () => {
    expect(toCodeUrl(7, "src/main.ts", { start: 1, end: 3 })).toBe("/projects/7/code/src/main.ts#L1-L3");
  });

  it("encodes each path segment but keeps the slashes", () => {
    expect(toCodeUrl(7, "my docs/a#b?.md")).toBe("/projects/7/code/my%20docs/a%23b%3F.md");
  });
});
