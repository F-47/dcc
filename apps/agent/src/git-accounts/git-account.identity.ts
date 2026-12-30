import type { TGitAccount, TGitCommitIdentity } from '@deveye/shared';
import { ConflictException } from '@nestjs/common';

// An account can only be used while it is signed in and its commit name and email are known.
export function requireCommitIdentity({
  username,
  name,
  email,
  sources,
}: TGitAccount): TGitCommitIdentity {
  if (sources.length === 0) {
    throw new ConflictException(`${username} is not signed in on this device.`);
  }

  if (!name || !email) {
    throw new ConflictException(
      `Set the commit name and email of ${username} first.`,
    );
  }

  return { name, email };
}
