import { describe, expect, it } from "vitest";
import { devServerLogsUrl } from "./dev-server-url";

describe("devServerLogsUrl", () => {
  it("links inside the project", () => {
    expect(devServerLogsUrl({ id: "srv-5", projectId: 2 })).toBe("/projects/2/dev-servers/srv-5/logs");
  });

  it("links to the global page for a server without a project", () => {
    expect(devServerLogsUrl({ id: "srv-5", projectId: null })).toBe("/dev-servers/srv-5/logs");
  });
});
