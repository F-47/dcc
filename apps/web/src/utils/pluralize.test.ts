import { describe, expect, it } from "vitest";
import { pluralize } from "./pluralize";

describe("pluralize", () => {
  it.each([
    [0, "0 files"],
    [1, "1 file"],
    [2, "2 files"],
  ])("writes %i as %j", (count, text) => {
    expect(pluralize(count, "file")).toBe(text);
  });
});
