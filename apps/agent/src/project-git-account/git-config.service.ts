import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { GitCommands } from '../git/git.commands.js';

export type TGitConfig = Record<string, string[]>;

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

  async readUser(path: string) {
    const [name, email] = await Promise.all([
      this.readEffective(path, 'user.name'),
      this.readEffective(path, 'user.email'),
    ]);

    return {
      name: name?.value ?? null,
      email: email?.value ?? null,
      isLocal: [name, email].some((entry) => entry?.isLocal),
    };
  }

  private async readEffective(path: string, key: string) {
    const output = await this.runOrNull(
      ['config', '-z', '--show-scope', '--get', key],
      path,
      KEY_NOT_FOUND,
    );

    if (output === null) return null;

    const [scope, value] = output.split('\0');

    return value ? { value, isLocal: LOCAL_SCOPES.includes(scope) } : null;
  }

  private async readBackup(path: string): Promise<TGitConfig | null> {
    const [value] = (await this.readLocal(path, [BACKUP_KEY]))[BACKUP_KEY];

    return value ? backupSchema.parse(JSON.parse(value)) : null;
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

export function isSameValues(a: string[], b: string[]) {
  return JSON.stringify(a) === JSON.stringify(b);
}
