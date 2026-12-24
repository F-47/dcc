import { ConflictException } from '@nestjs/common';
import { tellDesktop } from './desktop-messages.js';

let finishPicking: ((folder: string | null) => void) | null = null;

export function pickFolderInDesktop(
  startFolder: string,
): Promise<string | null> {
  if (finishPicking) {
    throw new ConflictException('A folder picker is already open.');
  }

  return new Promise((resolve) => {
    finishPicking = resolve;
    tellDesktop({ pickFolder: startFolder });
  });
}

export function folderPicked(folder: string | null): void {
  finishPicking?.(folder);
  finishPicking = null;
}
