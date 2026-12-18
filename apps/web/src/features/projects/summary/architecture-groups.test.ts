import { describe, expect, it } from "vitest";
import { groupParts, type TPartKind } from "./architecture-groups";

const part = (name: string, kind: TPartKind, group: string | null = null) => ({
  name,
  kind,
  group,
  path: null,
  role: "",
});

describe("groupParts", () => {
  it("keeps the parts of one app together and groups the rest by kind", () => {
    const groups = groupParts([
      part("Auth", "module", "api"),
      part("Web", "app"),
      part("Postgres", "storage"),
      part("Cache", "storage", "api"),
      part("Desktop", "app"),
    ]);

    expect(groups.map(({ title, parts }) => [title, parts.map(({ name }) => name)])).toEqual([
      ["api", ["Auth", "Cache"]],
      ["Apps", ["Web", "Desktop"]],
      ["Storage", ["Postgres"]],
    ]);
  });

  it("doesn't mix an app called like a kind with that kind", () => {
    const groups = groupParts([part("Files", "module", "Storage"), part("Postgres", "storage")]);

    expect(groups.map(({ parts }) => parts.length)).toEqual([1, 1]);
    expect(new Set(groups.map(({ key }) => key)).size).toBe(2);
  });
});
