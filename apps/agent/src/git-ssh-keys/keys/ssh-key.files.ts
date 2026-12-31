import type { TGitAccountKey, TGitSshKey, TSshKeyFile } from '@deveye/shared';
import { ConflictException, HttpException } from '@nestjs/common';
import { link, mkdtemp, readdir, readFile, rm, unlink } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { errorCodeOf, pathExists } from '../../common/file-checks.js';
import {
  createKeyDirectory,
  devEyeKeyDirectory,
  keyFileName,
  sshDirectory,
} from './ssh-key.directory.js';
import { runSshKeygen } from './ssh-keygen.js';
import { readUserSshConfig } from '../ssh-user.config.js';
import { parsePublicKey } from './ssh-public-key.js';

export type TKeyFile = Omit<TSshKeyFile, 'usedBy'>;

const PUBLIC_SUFFIX = '.pub';
const MAX_KEYS = 20;

// The keys a user can choose from: those next to their public half in the usual places, or named in the SSH config.
export async function findKeyFiles(): Promise<TKeyFile[]> {
  const directories = [sshDirectory(), devEyeKeyDirectory()];
  const found = (await Promise.all(directories.map(findInDirectory))).flat();
  const configured = new Set(
    (await readUserSshConfig()).flatMap(({ keyPaths }) => keyPaths),
  );
  const elsewhere = [...configured].filter(
    (path) => !found.some((file) => file.path === path),
  );

  return [...found, ...(await Promise.all(elsewhere.map(findKeyFile))).flat()];
}

// Never replaces a file: the pair is made aside and then linked under the first free name.
export async function generateKey({
  host,
  username,
}: TGitAccountKey): Promise<string> {
  const directory = await createKeyDirectory();
  // The suffix also keeps names that end in a dot valid on Windows.
  const name = `${keyFileName({ host, username })}_ed25519`;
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
    for (let number = 1; number <= MAX_KEYS; number += 1) {
      const path = join(directory, number === 1 ? name : `${name}_${number}`);

      if (await publish(draft, path)) return path;
    }
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }

  throw new ConflictException(
    `${username} on ${host} already has ${MAX_KEYS} generated keys.`,
  );
}

export async function inspectKey(path: string): Promise<TGitSshKey> {
  const stored = await readPublicKey(path);

  if (!(await pathExists(path))) return toKeyResult(path, 'missing', stored);

  try {
    // The empty passphrase keeps it from asking. It prints the public half only.
    const actual = parsePublicKey(
      await runSshKeygen(['-y', '-P', '', '-f', path]),
    );
    const isPair =
      actual !== null &&
      (stored === null || stored.fingerprint === actual.fingerprint);

    return toKeyResult(path, isPair ? 'ready' : 'invalid', stored ?? actual);
  } catch (error) {
    if (error instanceof HttpException) throw error;

    return toKeyResult(path, readFailure(error), stored);
  }
}

// The private half goes first, so what is left after a failure cannot sign in.
export async function deleteKey(path: string): Promise<void> {
  await rm(path, { force: true });
  await rm(path + PUBLIC_SUFFIX, { force: true });
}

function isGenerated(path: string) {
  return dirname(path) === devEyeKeyDirectory();
}

async function findInDirectory(directory: string): Promise<TKeyFile[]> {
  const names = await readdir(directory).catch((error: unknown) => {
    if (errorCodeOf(error) === 'ENOENT') return [];

    throw error;
  });
  const keys = await Promise.all(
    names
      .filter((name) => name.endsWith(PUBLIC_SUFFIX))
      .map((name) =>
        findKeyFile(join(directory, name.slice(0, -PUBLIC_SUFFIX.length))),
      ),
  );

  return keys.flat();
}

async function findKeyFile(path: string): Promise<TKeyFile[]> {
  const key = await readPublicKey(path);

  return key && (await pathExists(path))
    ? [{ path, ...key, isGenerated: isGenerated(path) }]
    : [];
}

// Returns false when either name is taken.
async function publish(draft: string, path: string): Promise<boolean> {
  if (!(await linkIfFree(draft, path))) return false;

  try {
    if (await linkIfFree(draft + PUBLIC_SUFFIX, path + PUBLIC_SUFFIX))
      return true;
  } catch (error) {
    await unlink(path);

    throw error;
  }

  // Made by this call a moment ago, so nothing of the user is removed.
  await unlink(path);

  return false;
}

async function linkIfFree(from: string, to: string): Promise<boolean> {
  try {
    await link(from, to);

    return true;
  } catch (error) {
    if (errorCodeOf(error) === 'EEXIST') return false;

    throw error;
  }
}

async function readPublicKey(path: string) {
  try {
    return parsePublicKey(await readFile(path + PUBLIC_SUFFIX, 'utf8'));
  } catch (error) {
    if (errorCodeOf(error) === 'ENOENT') return null;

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

function toKeyResult(
  path: string,
  state: TGitSshKey['state'],
  key: Pick<TSshKeyFile, 'publicKey' | 'fingerprint'> | null,
): TGitSshKey {
  return {
    path,
    state,
    isGenerated: isGenerated(path),
    publicKey: key?.publicKey ?? null,
    fingerprint: key?.fingerprint ?? null,
  };
}
