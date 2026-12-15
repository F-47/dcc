import { describe, expect, it } from "vitest";
import type { TTerminalSession } from "@dcc/shared";
import { terminalPlace } from "./terminal-place";

const session = (projectName: string | null, isRunning: boolean) => ({ projectName, isRunning }) as TTerminalSession;

describe("terminalPlace", () => {
  it("names the project", () => {
    expect(terminalPlace(session("dcc", true))).toBe("dcc");
  });

  it("falls back to the home folder", () => {
    expect(terminalPlace(session(null, true))).toBe("Home folder");
  });

  it("marks an exited session", () => {
    expect(terminalPlace(session("dcc", false))).toBe("dcc, exited");
  });
});
