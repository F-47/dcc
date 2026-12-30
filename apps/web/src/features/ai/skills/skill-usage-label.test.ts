import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TSkill, TSkillUsage, TSkillUsageReport } from "@deveye/shared";
import { describeSkillUsage, findSkillUsage } from "./skill-usage-label";

const usage: TSkillUsage = { total: 3, lastUsedAt: null, byTool: {} };

describe("findSkillUsage", () => {
  const report = { skills: { review: usage } } as unknown as TSkillUsageReport;

  it("matches a plugin skill by its short name, ignoring case", () => {
    expect(findSkillUsage({ name: "my-plugin:Review" } as TSkill, report)).toBe(usage);
  });

  it("is null for an unused skill", () => {
    expect(findSkillUsage({ name: "deploy" } as TSkill, report)).toBeNull();
  });

  it("is null before the report loads", () => {
    expect(findSkillUsage({ name: "review" } as TSkill, undefined)).toBeNull();
  });
});

describe("describeSkillUsage", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-10T12:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("says when a skill was never used", () => {
    expect(describeSkillUsage(null)).toBe("Not used");
  });

  it("counts the uses", () => {
    expect(describeSkillUsage({ ...usage, total: 1 })).toBe("1 use");
  });

  it("adds when it was last used", () => {
    const lastUsed = new Intl.RelativeTimeFormat(undefined, { numeric: "auto" }).format(-2, "day");

    expect(describeSkillUsage({ ...usage, lastUsedAt: "2026-06-08T12:00:00Z" })).toBe(`3 uses · last ${lastUsed}`);
  });
});
