import type { TGitCommitIdentity, TGitGlobalIdentity } from '@deveye/shared';
import { ConflictException } from '@nestjs/common';
import { errorCodeOf } from '../common/file-checks.js';
import { runTool } from '../common/run-tool.js';

const NAME_KEY = 'user.name';
const EMAIL_KEY = 'user.email';

export async function readGlobalIdentity(): Promise<TGitGlobalIdentity> {
  const [name, email] = await Promise.all([
    readValue(NAME_KEY, ['--includes']),
    readValue(EMAIL_KEY, ['--includes']),
  ]);

  return { name, email };
}

// Puts the previous values back when a later step fails, so the change is all or nothing.
export async function replaceGlobalIdentity(
  identity: TGitCommitIdentity,
  afterWrite: () => Promise<void>,
): Promise<void> {
  const [name, email] = await Promise.all([
    readValue(NAME_KEY),
    readValue(EMAIL_KEY),
  ]);

  try {
    await writeValue(NAME_KEY, identity.name);
    await writeValue(EMAIL_KEY, identity.email);

    const current = await readGlobalIdentity();

    if (current.name !== identity.name || current.email !== identity.email) {
      throw new ConflictException(
        'Another file included by your global Git config sets the name or email.',
      );
    }

    await afterWrite();
  } catch (error) {
    await writeValue(NAME_KEY, name);
    await writeValue(EMAIL_KEY, email);

    throw error;
  }
}

async function readValue(key: string, args: string[] = []) {
  try {
    const value = await runTool('git', [
      'config',
      '--global',
      ...args,
      '--get',
      key,
    ]);

    return value.trim() || null;
  } catch (error) {
    if (errorCodeOf(error) === 1) return null;

    throw error;
  }
}

async function writeValue(key: string, value: string | null) {
  if (value !== null) {
    await runTool('git', [
      'config',
      '--global',
      '--replace-all',
      '--end-of-options',
      key,
      value,
    ]);
  } else if ((await readValue(key)) !== null) {
    await runTool('git', ['config', '--global', '--unset-all', key]);
  }
}
