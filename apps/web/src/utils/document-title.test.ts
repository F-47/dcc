import { beforeEach, describe, expect, it } from "vitest";
import { setDocumentBadge, setDocumentTitle } from "./document-title";

beforeEach(() => {
  document.title = "";
});

describe("setDocumentTitle", () => {
  it("sets the title", () => {
    setDocumentTitle("Projects");

    expect(document.title).toBe("Projects");
  });

  it("keeps an existing badge", () => {
    document.title = "(3) Projects";

    setDocumentTitle("Todos");

    expect(document.title).toBe("(3) Todos");
  });
});

describe("setDocumentBadge", () => {
  it("adds a badge", () => {
    document.title = "Projects";

    setDocumentBadge(2);

    expect(document.title).toBe("(2) Projects");
  });

  it("replaces the badge instead of stacking it", () => {
    document.title = "(2) Projects";

    setDocumentBadge(5);

    expect(document.title).toBe("(5) Projects");
  });

  it("removes the badge at zero", () => {
    document.title = "(2) Projects";

    setDocumentBadge(0);

    expect(document.title).toBe("Projects");
  });

  it("ignores parentheses that are not a badge", () => {
    document.title = "(draft) Notes";

    setDocumentBadge(1);

    expect(document.title).toBe("(1) (draft) Notes");
  });
});
