import { describe, expect, it } from "vitest";
import type { TSkill, TSkillLink } from "@deveye/shared";
import { describeSyncResult, missingTools, toolNames } from "./skill-sync-label";

const skillIn = (tools: TSkill["tools"], synced = false) => ({ tools, synced }) as TSkill;
const links = (count: number) => Array.from({ length: count }, () => ({}) as TSkillLink);

describe("missingTools", () => {
  it("lists the tools the skill is missing from", () => {
    expect(missingTools(skillIn(["claude-code"]))).toEqual(["opencode", "codex", "antigravity"]);
  });

  it("is empty for a synced skill", () => {
    expect(missingTools(skillIn(["claude-code"], true))).toEqual([]);
  });
});

describe("toolNames", () => {
  it("joins the tool names into a sentence", () => {
    expect(toolNames(["claude-code", "codex", "opencode"])).toBe("Claude Code, Codex, and OpenCode");
  });

  it("names a single tool", () => {
    expect(toolNames(["codex"])).toBe("Codex");
  });
});

describe("describeSyncResult", () => {
  it("says when there was nothing to do", () => {
    expect(describeSyncResult({ links: [], conflicts: [] })).toBe("Nothing new to link.");
  });

  it("counts the links", () => {
    expect(describeSyncResult({ links: links(1), conflicts: [] })).toBe("Created 1 link.");
    expect(describeSyncResult({ links: links(3), conflicts: [] })).toBe("Created 3 links.");
  });

  it("mentions skipped clashes", () => {
    expect(describeSyncResult({ links: links(2), conflicts: links(1) })).toBe(
      "Created 2 links, skipped 1 that clash with another skill's name.",
    );
  });
});
