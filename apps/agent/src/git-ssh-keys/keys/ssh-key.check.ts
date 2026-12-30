import {
  toSshHost,
  type TGitAccountKey,
  type TSshKeyCheck,
} from '@deveye/shared';
import { accountConfigPath, findConnection } from '../ssh-account.config.js';
import { runSsh } from '../ssh-client.js';
import {
  isImpostor,
  isPublished,
  isTrustedByDevEye,
  scanHostKey,
  trustHostKey,
} from '../ssh-host-keys.js';

// How GitHub, GitLab and Gitea greet whoever signed in.
const GREETINGS = [
  /^Hi ([^\s!]+)! You've successfully authenticated/m,
  /^Welcome to GitLab, @([^\s!]+)!/m,
  /^Hi there, ([^\s!]+)! You've successfully authenticated/m,
];

// Signs in like Git would, so it also tells which account the site takes the key for.
export async function checkKey(account: TGitAccountKey): Promise<TSshKeyCheck> {
  const { isSuccess, output } = await runSsh([
    '-F',
    accountConfigPath(account).replaceAll('\\', '/'),
    '-T',
    '-o',
    'BatchMode=yes',
    '-o',
    'ConnectTimeout=8',
    `git@${toSshHost(account)}`,
  ]);
  const username = findGreeted(output);

  if (username !== null) {
    const isAccount = username.toLowerCase() === account.username.toLowerCase();

    return checkResult(isAccount ? 'connected' : 'other-account', { username });
  }

  if (isSuccess) return checkResult('connected');
  if (/IDENTIFICATION HAS CHANGED/.test(output)) {
    const canForgetHost = await isTrustedByDevEye(
      await findConnection(account),
    );

    return checkResult('changed-host', { canForgetHost });
  }
  if (/Permission denied/.test(output)) return checkResult('rejected');
  if (!/Host key verification failed/.test(output)) {
    return checkResult('unreachable');
  }

  return checkUnknownHost(account);
}

// Well-known sites are compared with what they publish, so the user has nothing to compare.
async function checkUnknownHost(
  account: TGitAccountKey,
): Promise<TSshKeyCheck> {
  const connection = await findConnection(account);
  const hostKey = await scanHostKey(connection);

  if (!hostKey) return checkResult('unreachable');

  const host = toSshHost(account);

  if (isImpostor(host, hostKey)) return checkResult('changed-host');

  // Trusted already and still refused, so asking SSH again would not end.
  if (isPublished(host, hostKey) && !(await isTrustedByDevEye(connection))) {
    await trustHostKey(hostKey);

    return checkKey(account);
  }

  return checkResult('unknown-host', { hostFingerprint: hostKey.fingerprint });
}

function findGreeted(output: string): string | null {
  for (const greeting of GREETINGS) {
    const username = greeting.exec(output.replaceAll('\r', ''))?.[1];

    if (username) return username;
  }

  return null;
}

function checkResult(
  state: TSshKeyCheck['state'],
  details: Partial<TSshKeyCheck> = {},
): TSshKeyCheck {
  return {
    state,
    username: null,
    hostFingerprint: null,
    canForgetHost: false,
    ...details,
  };
}
