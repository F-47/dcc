import {
  gitAccountKeySchema,
  toSshHost,
  type TGitAccountKey,
  type TSshDiscovery,
  type TSshKeyCheck,
  type TSshKeyWithoutAccount,
} from '@deveye/shared';
import { withTemporaryConfig } from '../ssh-account.config.js';
import { findSshCommand, runSsh } from '../ssh-client.js';
import { readUserSshConfig, type TUserSshHost } from '../ssh-user.config.js';
import { signIn } from './ssh-key.check.js';
import { inspectKey, type TKeyFile } from './ssh-key.files.js';

const MAX_LOOKUPS = 8;
const PUBLIC_SITES = ['github.com', 'gitlab.com'];

// Where these sites also listen, for networks that block the usual port.
const OTHER_NAMES = new Map([
  ['ssh.github.com', 'github.com'],
  ['altssh.gitlab.com', 'gitlab.com'],
]);

// "keyPaths" is null for a site that every key may be tried on.
type TSite = { host: string; keyPaths: string[] | null };

type TCandidate = TUserSshHost & { isGitServer?: boolean };

type TFoundAccount = TGitAccountKey & { keyPaths: string[] };

type TAttempt = { host: string; path: string; result: TSshKeyCheck };

type TFailedHost = TSshDiscovery['failedHosts'][number];

/** Signs in with each key on its own, because SSH would otherwise pick one of the user's keys itself. */
export async function discoverAccounts(
  files: TKeyFile[],
  knownHosts: string[],
  projectHosts: string[],
): Promise<Omit<TSshDiscovery, 'accounts'> & { accounts: TFoundAccount[] }> {
  // Says why when the user's SSH command can't be given a key.
  await findSshCommand();

  const keys = await Promise.all(
    files.map(async ({ path, publicKey }) => ({
      path,
      state: publicKey.startsWith('sk-')
        ? ('hardware' as const)
        : (await inspectKey(path)).state,
    })),
  );
  // One with a passphrase works when the SSH agent holds it.
  const usable = keys
    .filter(({ state }) => state === 'ready' || state === 'passphrase')
    .map(({ path }) => path);
  const sites =
    usable.length > 0 ? await findSites(knownHosts, projectHosts) : [];
  const tried = await Promise.all(sites.map((site) => trySite(site, usable)));
  const attempts = tried.flatMap((site) => site.attempts);
  const accounts = groupByAccount(attempts);

  return {
    keyCount: files.length,
    hosts: sites.map(({ host }) => host),
    accounts,
    otherKeys: keys
      .filter(({ path }) =>
        accounts.every(({ keyPaths }) => !keyPaths.includes(path)),
      )
      .map(({ path, state }) => explainKey(path, state, attempts)),
    failedHosts: tried.flatMap(({ failure }) => failure ?? []),
  };
}

async function findSites(
  knownHosts: string[],
  projectHosts: string[],
): Promise<TSite[]> {
  const sites = new Map<string, TSite>(
    [...PUBLIC_SITES, ...knownHosts.map((host) => toSshHost({ host }))].map(
      (host) => [host, { host, keyPaths: null }],
    ),
  );
  const entries = [
    ...(await readUserSshConfig()),
    ...projectHosts.map((host) => ({
      alias: toSshHost({ host }),
      keyPaths: [],
      isGitServer: true,
    })),
  ];
  const configured: (TSite | null)[] = [];

  // Some people list hundreds of servers, and each one starts a program.
  for (let start = 0; start < entries.length; start += MAX_LOOKUPS) {
    const batch = entries.slice(start, start + MAX_LOOKUPS);
    configured.push(
      ...(await Promise.all(batch.map((entry) => toSite(entry, sites)))),
    );
  }

  for (const site of configured) {
    if (!site) continue;
    const { host, keyPaths } = site;
    const existing = sites.get(host);

    if (!existing) sites.set(host, site);
    else if (existing.keyPaths && keyPaths) existing.keyPaths.push(...keyPaths);
  }

  return [...sites.values()];
}

// An alias such as "github-work" leads to a site that is already listed. Other servers only count
// when their name or user says they host Git, so ordinary servers are never contacted.
async function toSite(
  { alias, keyPaths, isGitServer = false }: TCandidate,
  listed: Map<string, TSite>,
): Promise<TSite | null> {
  const { output } = await runSsh(['-G', alias]);
  const read = (name: string) =>
    new RegExp(`^${name} (.+?)\\r?$`, 'm').exec(output)?.[1].toLowerCase();
  const hostname = read('hostname') ?? alias;
  const site = OTHER_NAMES.get(hostname) ?? hostname;

  const hostsGit = isGitServer || read('user') === 'git' || /^git/i.test(alias);

  if (listed.has(site) || !hostsGit) return null;

  // Its remotes use the name the user gave it, so the account has to as well.
  return {
    host: alias.toLowerCase(),
    keyPaths: keyPaths.length > 0 ? [...keyPaths] : null,
  };
}

// One key after another: the first one settles whether the host can be trusted and reached.
async function trySite(
  { host, keyPaths }: TSite,
  usable: string[],
): Promise<{ attempts: TAttempt[]; failure?: TFailedHost }> {
  const attempts: TAttempt[] = [];

  for (const path of usable) {
    if (keyPaths && !keyPaths.includes(path)) continue;

    const result = await tryKey(host, path);
    const { state } = result;

    if (
      state === 'unknown-host' ||
      state === 'changed-host' ||
      state === 'unreachable'
    ) {
      return { attempts, failure: { host, state } };
    }
    attempts.push({ host, path, result });
  }

  return { attempts };
}

function tryKey(host: string, path: string): Promise<TSshKeyCheck> {
  return withTemporaryConfig({ host }, path, (config) =>
    signIn({ host }, config),
  ).catch((error: unknown) => {
    // Stopped by the time limit, so the server took the connection and never answered.
    if (error instanceof Error && 'killed' in error && error.killed) {
      return {
        state: 'unreachable',
        username: null,
        hostFingerprint: null,
        canForgetHost: false,
      };
    }

    throw error;
  });
}

function groupByAccount(attempts: TAttempt[]): TFoundAccount[] {
  const accounts = new Map<string, TFoundAccount>();

  for (const { host, path, result } of attempts) {
    const key = gitAccountKeySchema.safeParse({
      host,
      username: result.username,
    });
    if (!key.success) continue;

    const id = `${host}/${key.data.username}`.toLowerCase();
    const account = accounts.get(id) ?? { ...key.data, keyPaths: [] };
    account.keyPaths.push(path);
    accounts.set(id, account);
  }

  return [...accounts.values()];
}

function explainKey(
  path: string,
  state: Awaited<ReturnType<typeof inspectKey>>['state'] | 'hardware',
  attempts: TAttempt[],
): TSshKeyWithoutAccount {
  const accepted = attempts.find(
    (attempt) => attempt.path === path && attempt.result.state === 'connected',
  );

  if (accepted) {
    // GitHub greets a deploy key with the name of its repository, "owner/name".
    const isRepository = accepted.result.username?.includes('/') ?? false;

    return {
      path,
      reason: isRepository ? 'repository' : 'unnamed',
      host: accepted.host,
    };
  }

  if (state === 'ready') return { path, reason: 'unknown', host: null };

  return { path, reason: state === 'missing' ? 'invalid' : state, host: null };
}
