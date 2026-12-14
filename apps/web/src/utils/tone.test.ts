import { describe, expect, it } from "vitest";
import { getProjectTone, TONES } from "./tone";

describe("getProjectTone", () => {
  it("gives each project a stable tone", () => {
    expect(getProjectTone(7)).toBe(getProjectTone(7));
  });

  it("cycles through the tones", () => {
    expect(getProjectTone(0)).toBe(TONES[0]);
    expect(getProjectTone(TONES.length)).toBe(TONES[0]);
    expect(getProjectTone(TONES.length + 1)).toBe(TONES[1]);
  });

  it("handles negative ids", () => {
    expect(getProjectTone(-1)).toBe(TONES[1]);
  });
});
