import {
  toSshHost,
  type TGitAccountKey,
  type TSshKeyCheck,
} from '@deveye/shared';
import {
  accountConfigPath,
  findConnection,
  type TSshSite,
} from '../ssh-account.config.js';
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
  const result = await signIn(account, accountConfigPath(account));
  const isOther =
    result.username !== null &&
    result.username.toLowerCase() !== account.username.toLowerCase();

  return isOther ? { ...result, state: 'other-account' } : result;
}

// "connected" here only means that the site accepts the key, whoever it belongs to.
export async function signIn(
  site: TSshSite,
  configPath: string,
): Promise<TSshKeyCheck> {
  const { isSuccess, output } = await runSsh([
    '-F',
    configPath.replaceAll('\\', '/'),
    '-T',
    '-o',
    'BatchMode=yes',
    '-o',
    'ConnectTimeout=8',
    `git@${toSshHost(site)}`,
  ]);
  const username = findGreeted(output);

  if (username !== null) return checkResult('connected', { username });
  if (isSuccess) return checkResult('connected');
  if (/IDENTIFICATION HAS CHANGED/.test(output)) {
    const canForgetHost = await isTrustedByDevEye(await findConnection(site));

    return checkResult('changed-host', { canForgetHost });
  }
  if (/Permission denied/.test(output)) return checkResult('rejected');
  if (!/Host key verification failed/.test(output)) {
    return checkResult('unreachable');
  }

  return checkUnknownHost(site, configPath);
}

// Well-known sites are compared with what they publish, so the user has nothing to compare.
async function checkUnknownHost(
  site: TSshSite,
  configPath: string,
): Promise<TSshKeyCheck> {
  const connection = await findConnection(site);
  const hostKey = await scanHostKey(connection);

  if (!hostKey) return checkResult('unreachable');

  const host = toSshHost(site);

  if (isImpostor(host, hostKey)) return checkResult('changed-host');

  // Trusted already and still refused, so asking SSH again would not end.
  if (isPublished(host, hostKey) && !(await isTrustedByDevEye(connection))) {
    await trustHostKey(hostKey);

    return signIn(site, configPath);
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
