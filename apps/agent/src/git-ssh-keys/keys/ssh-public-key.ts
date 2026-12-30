import type { TSshKeyFile } from '@deveye/shared';
import { createHash } from 'node:crypto';

const PUBLIC_KEY =
  /^(ssh-ed25519|ssh-rsa|ecdsa-sha2-nistp(?:256|384|521)|sk-(?:ssh-ed25519|ecdsa-sha2-nistp256)@openssh\.com) ([A-Za-z0-9+/]+={0,2})(?: [^\r\n]*)?$/;

type TPublicKey = Pick<TSshKeyFile, 'publicKey' | 'fingerprint'>;

export function parsePublicKey(content: string): TPublicKey | null {
  const match = PUBLIC_KEY.exec(content.trim());

  if (!match) return null;

  const hash = createHash('sha256').update(Buffer.from(match[2], 'base64'));

  return {
    publicKey: match[0],
    // Written like ssh-keygen and the sites do, without padding.
    fingerprint: `SHA256:${hash.digest('base64').replace(/=+$/, '')}`,
  };
}
