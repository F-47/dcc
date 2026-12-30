import {
  JETBRAINS_GIT_SOURCE,
  type TGitAccountKey,
  type TGitLoginSource,
} from '@dcc/shared';
import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { errorCodeOf } from '../../common/file-checks.js';
import { runTool } from '../../common/run-tool.js';
import {
  parseCmdkeyList,
  parseCredentialManagerAccounts,
  parseGithubCliActiveUsers,
  parseGithubCliHosts,
  parseGitlabCliConfig,
  toAccountId,
} from './git-logins.parser.js';
import { findJetbrainsAccounts } from './jetbrains-accounts.js';

export type TGitLoginStore = {
  source: TGitLoginSource | typeof JETBRAINS_GIT_SOURCE;
  find: () => Promise<TGitAccountKey[]>;
  remove?: (login: TGitAccountKey) => Promise<void>;
};

const githubCli: TGitLoginStore = {
  source: 'GitHub CLI',
  find: async () => parseGithubCliHosts(await readGithubCliHosts()),
  remove: async ({ host, username }) => {
    await runTool('gh', [
      'auth',
      'logout',
      `--hostname=${host}`,
      `--user=${username}`,
    ]);
    await removeLeftoverGithubToken(`gh:${host}:${username}`);
  },
};

const gitlabCli: TGitLoginStore = {
  source: 'GitLab CLI',
  find: async () => parseGitlabCliConfig(await readGitlabCliConfig()),
  remove: async ({ host }) => {
    await runTool('glab', ['auth', 'logout', `--hostname=${host}`]);
  },
};

const gitCredentialManager: TGitLoginStore = {
  source: 'Git Credential Manager',
  find: async () =>
    parseCredentialManagerAccounts(
      await runTool('git', ['credential-manager', 'github', 'list']),
    ),
  remove: async ({ username }) => {
    await runTool('git', ['credential-manager', 'github', 'logout', username]);
  },
};

const windowsCredentialManager: TGitLoginStore = {
  source: 'Windows Credential Manager',
  find: async () =>
    (await readWindowsCredentials()).map(({ host, username }) => ({
      host,
      username,
    })),
  remove: async (login) => {
    for (const credential of await readWindowsCredentials()) {
      if (toAccountId(credential) === toAccountId(login)) {
        await runTool('cmdkey', [`/delete:${credential.target}`]);
      }
    }
  },
};

const jetbrainsIde: TGitLoginStore = {
  source: JETBRAINS_GIT_SOURCE,
  find: findJetbrainsAccounts,
};

export const GIT_LOGIN_STORES: TGitLoginStore[] = [
  githubCli,
  gitlabCli,
  gitCredentialManager,
  windowsCredentialManager,
  jetbrainsIde,
];

export async function findGithubCliActiveUsers() {
  try {
    return parseGithubCliActiveUsers(await readGithubCliHosts());
  } catch (error) {
    if (errorCodeOf(error) === 'ENOENT') {
      return new Map<string, string>();
    }

    throw error;
  }
}

function readGithubCliHosts() {
  return readFile(join(githubCliConfigDirectory(), 'hosts.yml'), 'utf8');
}

// gh reports success but keeps the stored token of an account that is not active.
async function removeLeftoverGithubToken(target: string) {
  if (process.platform !== 'win32') return;

  const entries = (await runTool('cmdkey', ['/list'])).split('\n');

  if (entries.some((entry) => entry.trim().endsWith(`target=${target}`))) {
    await runTool('cmdkey', [`/delete:${target}`]);
  }
}

async function readWindowsCredentials() {
  return process.platform === 'win32'
    ? parseCmdkeyList(await runTool('cmdkey', ['/list']))
    : [];
}

function githubCliConfigDirectory() {
  const { GH_CONFIG_DIR, XDG_CONFIG_HOME, APPDATA } = process.env;

  if (GH_CONFIG_DIR) return GH_CONFIG_DIR;
  if (XDG_CONFIG_HOME) return join(XDG_CONFIG_HOME, 'gh');
  if (process.platform === 'win32' && APPDATA) {
    return join(APPDATA, 'GitHub CLI');
  }

  return join(homedir(), '.config', 'gh');
}

// The same order as glab, which uses the first file it finds.
async function readGitlabCliConfig() {
  const { GLAB_CONFIG_DIR, XDG_CONFIG_HOME, LOCALAPPDATA } = process.env;

  const directories = GLAB_CONFIG_DIR
    ? [GLAB_CONFIG_DIR]
    : [
        join(homedir(), '.config', 'glab-cli'),
        XDG_CONFIG_HOME && join(XDG_CONFIG_HOME, 'glab-cli'),
        LOCALAPPDATA && join(LOCALAPPDATA, 'glab-cli'),
        join(homedir(), 'Library', 'Application Support', 'glab-cli'),
      ];

  for (const directory of directories) {
    if (!directory) continue;

    try {
      return await readFile(join(directory, 'config.yml'), 'utf8');
    } catch (error) {
      if (errorCodeOf(error) !== 'ENOENT') throw error;
    }
  }

  return '';
}
