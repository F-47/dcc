import type { TTerminalSession } from "@deveye/shared";

export function terminalPlace(session: TTerminalSession) {
  const place = session.serverName ?? session.projectName ?? session.folderName ?? "Home folder";
  return session.isRunning ? place : `${place}, exited`;
}
