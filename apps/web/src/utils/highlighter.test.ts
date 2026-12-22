import { describe, expect, it } from "vitest";
import { detectLanguage, highlightLines, splitPlainLines } from "./highlighter";

describe("detectLanguage", () => {
  it.each([
    ["src/main.ts", "ts"],
    ["apps/web/App.TSX", "tsx"],
    ["Dockerfile", "docker"],
    [".env", "dotenv"],
    ["apps/agent/.env.example", "dotenv"],
    [".env.production.local", "dotenv"],
    ["apps/agent/.prettierrc", "json"],
    [".gitattributes", "ini"],
    [".gitignore", "ini"],
    [".prettierignore", "ini"],
    ["public/favicon.svg", "xml"],
    ["eslint.config.mjs", "mjs"],
    ["build/Makefile", "make"],
  ])("detects %s", (path, language) => {
    expect(detectLanguage(path)).toBe(language);
  });

  it.each(["notes.unknownext", "LICENSE", ".env.local.backup"])("gives up on %s", (path) => {
    expect(detectLanguage(path)).toBeNull();
  });
});

describe("splitPlainLines", () => {
  it("splits on both line endings", () => {
    expect(splitPlainLines("a\r\nb\nc")).toEqual([[{ content: "a" }], [{ content: "b" }], [{ content: "c" }]]);
  });

  it("keeps a trailing empty line", () => {
    expect(splitPlainLines("a\n")).toHaveLength(2);
  });
});

describe("highlightLines", () => {
  it("keeps the text and adds colors", async () => {
    const lines = await highlightLines("const a = 1;\nlet b;", "ts");

    expect(lines).toHaveLength(2);
    expect(lines[0].map((token) => token.content).join("")).toBe("const a = 1;");
    expect(lines[0].some((token) => token.style)).toBe(true);
  });
});
