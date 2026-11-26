import type { TGitAccountKey, TGitSshKey, TSshKeyFile } from '@dcc/shared';
import { ConflictException, HttpException } from '@nestjs/common';
import {
  access,
  link,
  mkdtemp,
  readdir,
  readFile,
  rm,
  unlink,
} from 'node:fs/promises';
import { join } from 'node:path';
import {
  createKeyDirectory,
  dccKeyDirectory,
  sshDirectory,
} from './ssh-key.directory.js';
import { runSshKeygen } from './ssh-keygen.js';
import { parsePublicKey } from './ssh-public-key.js';

const PUBLIC_SUFFIX = '.pub';

// The keys a user can choose from: those next to their public half in the usual places.
export async function findKeyFiles(): Promise<TSshKeyFile[]> {
  const directories = [sshDirectory(), dccKeyDirectory()];
  const found = await Promise.all(directories.map(findInDirectory));

  return found.flat();
}

// Never replaces a file: the pair is made aside and then linked, which fails when a name is taken.
export async function generateKey({
  host,
  username,
}: TGitAccountKey): Promise<string> {
  const directory = await createKeyDirectory();
  const path = join(directory, toFileName({ host, username }));
  const workspace = await mkdtemp(join(directory, '.new-'));

  try {
    const draft = join(workspace, 'key');

    await runSshKeygen([
      '-q',
      '-t',
      'ed25519',
      '-N',
      '',
      '-C',
      `${username}@${host}`,
      '-f',
      draft,
    ]);
    await publish(draft, path);
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }

  return path;
}

export async function inspectKey(path: string): Promise<TGitSshKey> {
  const stored = await readPublicKey(path);

  if (!(await exists(path))) return describe(path, 'missing', stored);

  try {
    // The empty passphrase keeps it from asking. It prints the public half only.
    const actual = parsePublicKey(
      await runSshKeygen(['-y', '-P', '', '-f', path]),
    );
    const isPair =
      actual !== null &&
      (stored === null || stored.fingerprint === actual.fingerprint);

    return describe(path, isPair ? 'ready' : 'invalid', stored ?? actual);
  } catch (error) {
    if (error instanceof HttpException) throw error;

    return describe(path, readFailure(error), stored);
  }
}

async function findInDirectory(directory: string): Promise<TSshKeyFile[]> {
  const names = await readdir(directory).catch((error: unknown) => {
    if (isCode(error, 'ENOENT')) return [];

    throw error;
  });
  const keys = await Promise.all(
    names
      .filter((name) => name.endsWith(PUBLIC_SUFFIX))
      .map(async (name): Promise<TSshKeyFile[]> => {
        const path = join(directory, name.slice(0, -PUBLIC_SUFFIX.length));
        const key = await readPublicKey(path);

        return key && (await exists(path)) ? [{ path, ...key }] : [];
      }),
  );

  return keys.flat();
}

async function publish(draft: string, path: string) {
  try {
    await link(draft, path);
  } catch (error) {
    throw isCode(error, 'EEXIST') ? alreadyExists(path) : error;
  }

  try {
    await link(draft + PUBLIC_SUFFIX, path + PUBLIC_SUFFIX);
  } catch (error) {
    // Made by this call a moment ago, so nothing of the user is removed.
    await unlink(path);

    throw isCode(error, 'EEXIST') ? alreadyExists(path) : error;
  }
}

function alreadyExists(path: string) {
  return new ConflictException(
    `${path} already exists and is never replaced. Choose it as an existing key, or move it away first.`,
  );
}

async function readPublicKey(path: string) {
  try {
    return parsePublicKey(await readFile(path + PUBLIC_SUFFIX, 'utf8'));
  } catch (error) {
    if (isCode(error, 'ENOENT')) return null;

    throw error;
  }
}

function readFailure(error: unknown): TGitSshKey['state'] {
  const { stderr } = error as { stderr?: string };

  if (!stderr) throw error;
  if (/passphrase/i.test(stderr)) return 'passphrase';

  return /bad permissions|unprotected/i.test(stderr)
    ? 'unprotected'
    : 'invalid';
}

function describe(
  path: string,
  state: TGitSshKey['state'],
  key: Pick<TSshKeyFile, 'publicKey' | 'fingerprint'> | null,
): TGitSshKey {
  return {
    path,
    state,
    publicKey: key?.publicKey ?? null,
    fingerprint: key?.fingerprint ?? null,
  };
}

// The suffix keeps names that end in a dot valid on Windows.
function toFileName({ host, username }: TGitAccountKey) {
  return `${host.replace(':', '_')}-${username}_ed25519`;
}

function exists(path: string) {
  return access(path).then(
    () => true,
    () => false,
  );
}

function isCode(error: unknown, code: string) {
  return (error as NodeJS.ErrnoException).code === code;
}
