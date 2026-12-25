import type { TTerminalSession } from "@dcc/shared";

export function terminalPlace(session: TTerminalSession) {
  const place = session.serverName ?? session.projectName ?? "Home folder";
  return session.isRunning ? place : `${place}, exited`;
}
