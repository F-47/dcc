import type { TSshKeyFile } from '@dcc/shared';
import { appendFile } from 'node:fs/promises';
import { knownHostsPath, type TSshConnection } from './ssh-account.config.js';
import { runSshKeyscan } from './ssh-client.js';
import { createKeyDirectory } from './ssh-key.directory.js';
import { parsePublicKey } from './ssh-public-key.js';

// The order SSH prefers them in.
const TYPES = ['ssh-ed25519', 'ecdsa-sha2-nistp256', 'ssh-rsa'];

type THostKey = { line: string; fingerprint: TSshKeyFile['fingerprint'] };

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

// Kept apart from the user's own known_hosts, which stays as it is.
export async function trustHostKey({ line }: THostKey): Promise<void> {
  await createKeyDirectory();
  await appendFile(knownHostsPath(), `${line}\n`, { mode: 0o600 });
}
