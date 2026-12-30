import { ConflictException } from '@nestjs/common';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { nullIfMissing } from '../common/file-checks.js';

const BYTE_ORDER_MARK = /^(?:\uFEFF|\xef\xbb\xbf)/;

type TProfileLine = { path: string; line: string; hidden: string };

export async function hideLines(
  lines: { path: string; index: number; text: string; hidden: string }[],
): Promise<void> {
  for (const { path, index, text, hidden } of lines) {
    await editLines(path, (all) => {
      if (all[index] === undefined || toPlain(all[index]) !== text) {
        throw new ConflictException(`${path} just changed. Try again.`);
      }
      all[index] = swap(all[index], text, hidden);
    });
  }
}

export async function showLines(lines: TProfileLine[]): Promise<void> {
  for (const { path, line, hidden } of lines) {
    await editLines(path, (all) => {
      const index = all.findIndex((one) => toPlain(one) === hidden);
      if (index !== -1) all[index] = swap(all[index], hidden, line);
      else if (!all.some((one) => toPlain(one) === line)) {
        all.splice(all.at(-1) === '' ? -1 : all.length, 0, toBytes(line));
      }
    });
  }
}

// Latin-1 keeps every byte, whatever encoding the profile really has.
async function editLines(
  path: string,
  edit: (lines: string[]) => void,
): Promise<void> {
  const text = (await readFile(path, 'latin1').catch(nullIfMissing)) ?? '';
  const lines = text.split('\n');
  edit(lines);
  const edited = lines.join('\n');
  if (edited === text) return;

  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, edited, 'latin1');
}

export function toPlain(line: string): string {
  return Buffer.from(line, 'latin1')
    .toString('utf8')
    .replace(BYTE_ORDER_MARK, '')
    .replace(/\r$/, '');
}

function swap(line: string, from: string, to: string): string {
  return line.replace(toBytes(from), () => toBytes(to));
}

function toBytes(text: string): string {
  return Buffer.from(text, 'utf8').toString('latin1');
}
