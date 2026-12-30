import type { TDesktopAlert } from '@deveye/shared';
import { createInterface } from 'node:readline';

type TDesktopMessage =
  | { url: string }
  | { error: string }
  | { terminals: number }
  | { pickFolder: string }
  | { alert: TDesktopAlert };

type TDesktopReply = 'quit' | { folder: string | null };

// The desktop app reads these lines from the agent's output and keeps them out of its log.
export function tellDesktop(message: TDesktopMessage): void {
  process.stdout.write(`DEVEYE_DESKTOP ${JSON.stringify(message)}\n`);
}

export function listenToDesktop(
  onReply: (reply: TDesktopReply) => void,
  onClose: () => void,
): void {
  createInterface({ input: process.stdin })
    .on('line', (line) => onReply(JSON.parse(line) as TDesktopReply))
    .once('close', onClose);
}
