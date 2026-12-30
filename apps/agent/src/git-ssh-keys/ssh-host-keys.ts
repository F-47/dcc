import type { TSshKeyFile } from '@deveye/shared';
import { appendFile, readFile, rename, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { errorCodeOf } from '../common/file-checks.js';
import { knownHostsPath, type TSshConnection } from './ssh-account.config.js';
import { runSshKeyscan } from './ssh-client.js';
import { createKeyDirectory } from './keys/ssh-key.directory.js';
import { parsePublicKey } from './keys/ssh-public-key.js';

// The order SSH prefers them in.
const TYPES = ['ssh-ed25519', 'ecdsa-sha2-nistp256', 'ssh-rsa'];

// Ed25519, as these sites publish it. A server that shows another one is not trusted at all.
const PUBLISHED_FINGERPRINTS = new Map([
  ['github.com', 'SHA256:+DiY3wvvV6TuJJhbpZisF/zLDA0zPMSvHdkr4UvCOqU'],
  ['gitlab.com', 'SHA256:eUXGGm1YGsMAS7vkcx6JOJdOGHPem5gQp4taiCfCLB8'],
]);

export type THostKey = {
  line: string;
  fingerprint: TSshKeyFile['fingerprint'];
};

export async function scanHostKey({
  hostname,
  port,
}: TSshConnection): Promise<THostKey | null> {
  const { output } = await runSshKeyscan([
    '-T',
    '5',
    '-t',
    'ed25519,ecdsa,rsa',
    '-p',
    port,
    hostname,
  ]);
  const lines = output.split(/\r?\n/);

  for (const type of TYPES) {
    const line = lines.find((item) => item.split(' ')[1] === type);
    const key = line && parsePublicKey(line.slice(line.indexOf(' ') + 1));

    if (line && key) return { line, fingerprint: key.fingerprint };
  }

  return null;
}

export function isPublished(host: string, { fingerprint }: THostKey): boolean {
  return PUBLISHED_FINGERPRINTS.get(host) === fingerprint;
}

export function isImpostor(host: string, hostKey: THostKey): boolean {
  return PUBLISHED_FINGERPRINTS.has(host) && !isPublished(host, hostKey);
}

// Kept apart from the user's own known_hosts, which stays as it is.
export async function trustHostKey({ line }: THostKey): Promise<void> {
  await createKeyDirectory();
  await appendFile(knownHostsPath(), `${line}\n`, { mode: 0o600 });
}

export async function isTrustedByDevEye(
  connection: TSshConnection,
): Promise<boolean> {
  const lines = await readKnownHosts();

  return lines.some((line) => isLineOf(line, connection));
}

export async function forgetHost(connection: TSshConnection): Promise<void> {
  const lines = await readKnownHosts();
  const kept = lines.filter((line) => !isLineOf(line, connection));
  const draft = `${knownHostsPath()}.${randomUUID()}`;

  await writeFile(draft, kept.join('\n'), { mode: 0o600 });
  await rename(draft, knownHostsPath());
}

async function readKnownHosts(): Promise<string[]> {
  try {
    return (await readFile(knownHostsPath(), 'utf8')).split(/\r?\n/);
  } catch (error) {
    if (errorCodeOf(error) === 'ENOENT') return [];

    throw error;
  }
}

function isLineOf(line: string, { hostname, port }: TSshConnection): boolean {
  const name = port === '22' ? hostname : `[${hostname}]:${port}`;

  return line.split(' ')[0].split(',').includes(name);
}
