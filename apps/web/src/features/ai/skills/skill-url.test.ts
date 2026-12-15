import { describe, expect, it } from "vitest";
import { skillPageUrl } from "./skill-url";

describe("skillPageUrl", () => {
  it("links to the global skill page", () => {
    expect(skillPageUrl("review")).toBe("/ai/skills/review");
  });

  it("links inside a project", () => {
    expect(skillPageUrl("review", "4")).toBe("/projects/4/ai/skills/review");
  });
});
