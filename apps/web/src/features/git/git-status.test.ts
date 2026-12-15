import { describe, expect, it } from "vitest";
import { changeLabel, groupGitFiles, primaryChangeCode } from "./git-status";

const file = (status: string, path = "a.ts") => ({ status, path });

describe("changeLabel", () => {
  it("names known codes", () => {
    expect(changeLabel("M")).toBe("Modified");
    expect(changeLabel("!")).toBe("Conflict");
  });

  it("falls back to the raw code", () => {
    expect(changeLabel("X")).toBe("X");
  });
});

describe("primaryChangeCode", () => {
  it.each([
    ["??", "?"],
    ["UU", "!"],
    ["AA", "!"],
    ["M ", "M"],
    [" M", "M"],
    ["AM", "A"],
    [" D", "D"],
  ])("maps %j to %j", (status, code) => {
    expect(primaryChangeCode(file(status))).toBe(code);
  });
});

describe("groupGitFiles", () => {
  it("returns empty groups for no files", () => {
    expect(groupGitFiles([])).toEqual({ conflicts: [], staged: [], unstaged: [], untracked: [] });
  });

  it("sorts files into their groups", () => {
    const staged = file("A ", "new.ts");
    const unstaged = file(" M", "edit.ts");
    const untracked = file("??", "tmp.ts");
    const conflict = file("UU", "merge.ts");

    const groups = groupGitFiles([staged, unstaged, untracked, conflict]);

    expect(groups.staged).toEqual([{ file: staged, code: "A" }]);
    expect(groups.unstaged).toEqual([{ file: unstaged, code: "M" }]);
    expect(groups.untracked).toEqual([{ file: untracked, code: "?" }]);
    expect(groups.conflicts).toEqual([{ file: conflict, code: "!" }]);
  });

  it("lists a file changed in both index and worktree in both groups", () => {
    const both = file("MM");

    const groups = groupGitFiles([both]);

    expect(groups.staged).toEqual([{ file: both, code: "M" }]);
    expect(groups.unstaged).toEqual([{ file: both, code: "M" }]);
  });
});
