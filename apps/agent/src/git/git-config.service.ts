import type { TRepositoryAccount } from '@dcc/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { z } from 'zod';
import { GitCommands } from './git.commands.js';

export type TGitConfig = Record<string, string[]>;

export type TGitConfigSnapshot = {
  user: Pick<TRepositoryAccount, 'name' | 'email' | 'isLocal'>;
  localKeys: string[];
  // What DCC replaced, or null when it does not manage the repository.
  backup: TGitConfig | null;
};

type TGitConfigEntry = { scope: string; key: string; value: string };

// Exit codes Git uses to say "there is no such value", as opposed to a real failure.
const KEY_NOT_FOUND = 1;
const NOTHING_TO_UNSET = 5;

// What DCC replaced, kept in the repository itself so it can always be put back.
const BACKUP_KEY = 'dcc.previousconfig';

const LOCAL_SCOPES = ['local', 'worktree'];

const backupSchema = z.record(z.string(), z.array(z.string()));

@Injectable()
export class GitConfigService {
  constructor(private readonly gitCommands: GitCommands) {}

  // Writes `config`, and puts back every key DCC managed before that is not in it.
  async apply(path: string, config: TGitConfig): Promise<void> {
    const backup = (await this.readBackup(path)) ?? {};
    const nextBackup: TGitConfig = {
      ...(await this.readLocal(path, Object.keys(config))),
      ...backup,
    };
    const before = await this.readLocal(path, Object.keys(nextBackup));

    try {
      await this.writeValues(path, BACKUP_KEY, [JSON.stringify(nextBackup)]);
      await this.writeChanges(path, before, { ...nextBackup, ...config });
    } catch (error) {
      await this.writeAll(path, before);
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

    await this.writeAll(path, backup);
    await this.writeValues(path, BACKUP_KEY, []);
  }

  async isManaged(path: string): Promise<boolean> {
    return (await this.readBackup(path)) !== null;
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

  // Everything needed to describe a project in one command, because project lists ask for many at once.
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
      backup: parseBackup(local.find(({ key }) => key === BACKUP_KEY)?.value),
    };
  }

  // Subfolders and worktrees of one repository share their local config, so they have the same store.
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

    await this.writeAll(path, Object.fromEntries(changes));
  }

  private async writeAll(path: string, config: TGitConfig) {
    for (const [key, values] of Object.entries(config)) {
      await this.writeValues(path, key, values);
    }
  }

  private async writeValues(path: string, key: string, values: string[]) {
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
      if ((error as { code?: unknown }).code === emptyExitCode) return null;

      throw error;
    }
  }
}

// `scope NUL key LF value NUL`. A key without a value has no line feed.
function parseConfigList(output: string): TGitConfigEntry[] {
  const fields = output.split('\0').slice(0, -1);
  const entries: TGitConfigEntry[] = [];

  for (let i = 0; i < fields.length; i += 2) {
    const [key, ...lines] = fields[i + 1].split('\n');

    entries.push({ scope: fields[i], key, value: lines.join('\n') });
  }

  return entries;
}

// Git uses the last value of a key.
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
  return value ? backupSchema.parse(JSON.parse(value)) : null;
}

export function isSameValues(a: string[], b: string[]) {
  return JSON.stringify(a) === JSON.stringify(b);
}
