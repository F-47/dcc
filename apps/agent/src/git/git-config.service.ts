import type { TRepositoryAccount } from '@deveye/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { z } from 'zod';
import { errorCodeOf } from '../common/file-checks.js';
import { GitCommands } from './git.commands.js';
import { isAccountConfigKey, SSH_COMMAND } from './account-config-keys.js';

export type TGitConfig = Record<string, string[]>;

export type TGitConfigSnapshot = {
  user: Pick<TRepositoryAccount, 'name' | 'email' | 'isLocal'>;
  localKeys: string[];
  sshCommand: string | null;
  backup: TGitConfig | null;
};

type TGitConfigEntry = { scope: string; key: string; value: string };

const KEY_NOT_FOUND = 1;
const NOTHING_TO_UNSET = 5;

const BACKUP_KEY = 'deveye.previousconfig';

const OLD_BACKUP_KEY = 'dcc.previousconfig';

const LOCAL_SCOPES = ['local', 'worktree'];

const backupSchema = z.record(z.string(), z.array(z.string()));

@Injectable()
export class GitConfigService {
  constructor(private readonly gitCommands: GitCommands) {}

  async apply(path: string, config: TGitConfig): Promise<void> {
    const backup = (await this.readBackup(path)) ?? {};
    const before = await this.readLocal(path, [
      ...new Set([...Object.keys(config), ...Object.keys(backup)]),
    ]);
    const nextBackup: TGitConfig = {
      ...Object.fromEntries(
        Object.keys(config).map((key) => [key, before[key]]),
      ),
      ...backup,
    };
    const hasNewBackup =
      Object.keys(nextBackup).length !== Object.keys(backup).length ||
      Object.entries(nextBackup).some(
        ([key, values]) =>
          !(key in backup) || !isSameValues(values, backup[key]),
      );

    try {
      if (hasNewBackup) {
        await this.writeValues(path, BACKUP_KEY, [JSON.stringify(nextBackup)]);
      }

      await this.writeChanges(path, before, { ...nextBackup, ...config });
    } catch (error) {
      await this.writeConfig(path, before);
      await this.writeValues(
        path,
        BACKUP_KEY,
        Object.keys(backup).length > 0 ? [JSON.stringify(backup)] : [],
      );

      throw error;
    }
  }

  async restore(path: string): Promise<void> {
    const backup = await this.readBackup(path);

    if (!backup) return;

    await this.writeConfig(path, backup);
    await this.writeValues(path, BACKUP_KEY, []);
  }

  async isManaged(path: string): Promise<boolean> {
    return (await this.readBackup(path)) !== null;
  }

  async renameOldSettings(
    path: string,
    rename: (value: string) => string,
  ): Promise<void> {
    const { [OLD_BACKUP_KEY]: backup, [SSH_COMMAND]: commands } =
      await this.readLocal(path, [OLD_BACKUP_KEY, SSH_COMMAND]);
    const renamed = commands.map(rename);

    if (!isSameValues(commands, renamed)) {
      await this.writeValues(path, SSH_COMMAND, renamed);
    }
    if (backup.length > 0) {
      await this.gitCommands.run(
        ['config', '--local', '--rename-section', 'dcc', 'deveye'],
        path,
      );
    }
  }

  async readLocal(path: string, keys: string[]): Promise<TGitConfig> {
    const entries = await Promise.all(
      keys.map(async (key): Promise<[string, string[]]> => {
        const output = await this.runOrNull(
          ['config', '--local', '-z', '--get-all', key],
          path,
          KEY_NOT_FOUND,
        );

        return [key, output === null ? [] : output.split('\0').slice(0, -1)];
      }),
    );

    return Object.fromEntries(entries);
  }

  async readSnapshot(path: string): Promise<TGitConfigSnapshot> {
    const entries = parseConfigList(
      await this.gitCommands.run(
        ['config', '-z', '--show-scope', '--list'],
        path,
      ),
    );
    const local = entries.filter(({ scope }) => scope === 'local');

    return {
      user: findUser(entries),
      localKeys: [...new Set(local.map(({ key }) => key))],
      sshCommand:
        local.findLast(({ key }) => key === 'core.sshcommand')?.value ?? null,
      backup: parseBackup(local.find(({ key }) => key === BACKUP_KEY)?.value),
    };
  }

  async findStore(path: string): Promise<string | null> {
    try {
      await this.gitCommands.ensureProjectDirectory(path);

      const store = await this.gitCommands.run(
        ['rev-parse', '--path-format=absolute', '--git-common-dir'],
        path,
      );

      return process.platform === 'win32'
        ? store.trim().toLowerCase()
        : store.trim();
    } catch (error) {
      if (error instanceof NotFoundException) return null;

      if (this.gitCommands.getStderr(error).includes('not a git repository')) {
        return null;
      }

      throw error;
    }
  }

  private async readBackup(path: string): Promise<TGitConfig | null> {
    const [value] = (await this.readLocal(path, [BACKUP_KEY]))[BACKUP_KEY];

    return parseBackup(value);
  }

  private async writeChanges(
    path: string,
    current: TGitConfig,
    next: TGitConfig,
  ) {
    const changes = Object.entries(next).filter(
      ([key, values]) => !isSameValues(values, current[key]),
    );

    await this.writeConfig(path, Object.fromEntries(changes));
  }

  private async writeConfig(path: string, config: TGitConfig) {
    for (const [key, values] of Object.entries(config)) {
      await this.writeValues(path, key, values);
    }
  }

  private async writeValues(path: string, key: string, values: string[]) {
    // Each Git process takes a while to start, so one value is written in one step.
    if (values.length === 1) {
      await this.gitCommands.run(
        [
          'config',
          '--local',
          '--replace-all',
          '--end-of-options',
          key,
          values[0],
        ],
        path,
      );

      return;
    }

    await this.runOrNull(
      ['config', '--local', '--unset-all', key],
      path,
      NOTHING_TO_UNSET,
    );

    for (const value of values) {
      await this.gitCommands.run(
        ['config', '--local', '--add', '--end-of-options', key, value],
        path,
      );
    }
  }

  private async runOrNull(args: string[], path: string, emptyExitCode: number) {
    try {
      return await this.gitCommands.run(args, path);
    } catch (error) {
      if (errorCodeOf(error) === emptyExitCode) return null;

      throw error;
    }
  }
}

function parseConfigList(output: string): TGitConfigEntry[] {
  const fields = output.split('\0').slice(0, -1);
  const entries: TGitConfigEntry[] = [];

  for (let i = 0; i < fields.length; i += 2) {
    const [key, ...lines] = fields[i + 1].split('\n');

    entries.push({ scope: fields[i], key, value: lines.join('\n') });
  }

  return entries;
}

function findUser(entries: TGitConfigEntry[]): TGitConfigSnapshot['user'] {
  const name = entries.findLast(({ key }) => key === 'user.name');
  const email = entries.findLast(({ key }) => key === 'user.email');

  return {
    name: name?.value || null,
    email: email?.value || null,
    isLocal: [name, email].some(
      (entry) => entry && entry.value && LOCAL_SCOPES.includes(entry.scope),
    ),
  };
}

function parseBackup(value: string | undefined): TGitConfig | null {
  if (!value) return null;

  return Object.fromEntries(
    Object.entries(backupSchema.parse(JSON.parse(value))).filter(([key]) =>
      isAccountConfigKey(key),
    ),
  );
}

export function isSameValues(a: string[], b: string[]) {
  return JSON.stringify(a) === JSON.stringify(b);
}
