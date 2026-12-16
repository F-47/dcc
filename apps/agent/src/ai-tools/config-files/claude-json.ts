import { recordEntries, type TRecord } from './config-file.js';
import { isSameFolder } from '../history/session-folder.js';

export function claudeProjectEntry(
  claudeJson: TRecord | null,
  projectPath: string,
): TRecord {
  const match = recordEntries(claudeJson?.projects).find(([path]) =>
    isSameFolder(path, projectPath),
  );
  return match?.[1] ?? {};
}
