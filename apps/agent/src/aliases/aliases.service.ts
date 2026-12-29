import {
  aliasesSchema,
  type TAlias,
  type TAliases,
  type TAliasShell,
} from '@dcc/shared';
import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { pathExists } from '../common/file-checks.js';
import { readText, writeText } from '../common/text-file.js';
import { addProfileLine, hasProfileLine } from './alias-profile.js';
import { toAliasScript } from './alias-scripts.js';
import {
  ALIASES_FOLDER,
  findShellTargets,
  type TShellTarget,
} from './alias-shells.js';

const ALIASES_FILE = join(ALIASES_FOLDER, 'aliases.json');

@Injectable()
export class AliasesService {
  private readonly logger = new Logger(AliasesService.name);
  private pending: Promise<unknown> = Promise.resolve();

  async findAll(): Promise<TAliases> {
    const [aliases, targets] = await Promise.all([
      readAliases(),
      findShellTargets(),
    ]);
    const shells = await Promise.all(
      targets.map((target) => toShell(target, aliases)),
    );

    return { aliases, shells };
  }

  create(alias: TAlias): Promise<void> {
    return this.change((aliases) => {
      requireFreeName(aliases, alias.name);
      return [...aliases, alias];
    });
  }

  update(name: string, alias: TAlias): Promise<void> {
    return this.change((aliases) => {
      const others = withoutAlias(aliases, name);
      requireFreeName(others, alias.name);
      return [...others, alias];
    });
  }

  remove(name: string): Promise<void> {
    return this.change((aliases) => withoutAlias(aliases, name));
  }

  async setShell(id: string, isOn: boolean): Promise<void> {
    const targets = await findShellTargets();
    const target = targets.find((shell) => shell.id === id);
    if (!target) throw new NotFoundException('This shell was not found.');

    return this.enqueue(async () => {
      // The profile line only loads a script that exists, so it can stay.
      if (!isOn) return rm(target.script, { force: true });

      const script = toAliasScript(target.id, await readAliases());
      await addProfileLine(target);
      await writeText(target.script, script);
    });
  }

  private change(edit: (aliases: TAlias[]) => TAlias[]): Promise<void> {
    return this.enqueue(async () => {
      const aliases = edit(await readAliases()).sort((a, b) =>
        a.name.localeCompare(b.name),
      );
      await writeText(ALIASES_FILE, `${JSON.stringify(aliases, null, 2)}\n`);
      await this.updateScripts(aliases);
    });
  }

  // The aliases are saved by now, so a script that fails shows as out of date instead of failing the save.
  private async updateScripts(aliases: TAlias[]): Promise<void> {
    const targets = await findShellTargets();
    await Promise.all(
      targets.map(async ({ id, script }) => {
        try {
          if (await pathExists(script)) {
            await writeText(script, toAliasScript(id, aliases));
          }
        } catch (error) {
          this.logger.warn(`Couldn't update ${script}: ${String(error)}`);
        }
      }),
    );
  }

  private enqueue(task: () => Promise<void>): Promise<void> {
    const run = this.pending.then(task);
    this.pending = run.catch(() => {});
    return run;
  }
}

async function readAliases(): Promise<TAlias[]> {
  const text = await readText(ALIASES_FILE);
  if (text === null) return [];

  try {
    return aliasesSchema.parse(JSON.parse(text));
  } catch {
    throw new ConflictException(
      `Fix the mistake in ${ALIASES_FILE} first. DCC can't read it.`,
    );
  }
}

async function toShell(
  target: TShellTarget,
  aliases: TAlias[],
): Promise<TAliasShell> {
  const script = await readText(target.script);

  return {
    ...target,
    isOn: script !== null && (await hasProfileLine(target)),
    isCurrent: script === toAliasScript(target.id, aliases),
  };
}

// PowerShell ignores case, so GS and gs would replace each other there.
function requireFreeName(aliases: TAlias[], name: string): void {
  const isTaken = aliases.some(
    (alias) => alias.name.toLowerCase() === name.toLowerCase(),
  );
  if (isTaken) {
    throw new ConflictException(`You already have an alias named ${name}.`);
  }
}

function withoutAlias(aliases: TAlias[], name: string): TAlias[] {
  const others = aliases.filter((alias) => alias.name !== name);
  if (others.length === aliases.length) {
    throw new NotFoundException('This alias was not found.');
  }
  return others;
}
