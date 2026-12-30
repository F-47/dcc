import {
  aliasesSchema,
  type TAlias,
  type TAliases,
  type TFoundAlias,
} from '@dcc/shared';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { join } from 'node:path';
import { pathExists } from '../common/file-checks.js';
import { readText, writeText } from '../common/text-file.js';
import {
  describeShell,
  turnOffShell,
  turnOnShell,
  updateShell,
} from './alias-install.js';
import { ALIASES_FOLDER, findShellTargets } from './alias-shells.js';
import { findExistingAliases } from './found-aliases.js';

const ALIASES_FILE = join(ALIASES_FOLDER, 'aliases.json');

@Injectable()
export class AliasesService {
  private readonly logger = new Logger(AliasesService.name);
  private pending: Promise<unknown> = Promise.resolve();

  async findAll(): Promise<TAliases> {
    const found = await this.describe();
    if (found.shells.every(({ isOn, isCurrent }) => !isOn || isCurrent)) {
      return found;
    }

    await this.enqueue(async () => this.updateScripts(await readAliases()));
    return this.describe();
  }

  private async describe(): Promise<TAliases> {
    const [aliases, targets] = await Promise.all([
      readAliases(),
      findShellTargets(),
    ]);
    const shells = await Promise.all(
      targets.map((target) => describeShell(target, aliases)),
    );

    return { aliases, shells };
  }

  findExisting(): Promise<TFoundAlias[]> {
    return findExistingAliases();
  }

  async create(alias: TAlias): Promise<void> {
    await requireScriptFile(alias);
    return this.change((aliases) => {
      requireFreeName(aliases, alias.name);
      return [...aliases, alias];
    });
  }

  async update(name: string, alias: TAlias): Promise<void> {
    await requireScriptFile(alias);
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

    return this.enqueue(async () =>
      isOn ? turnOnShell(target, await readAliases()) : turnOffShell(target),
    );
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

  // The aliases are saved by now, so a script that fails shows as not synced instead of failing the save.
  private async updateScripts(aliases: TAlias[]): Promise<void> {
    const targets = await findShellTargets();
    await Promise.all(
      targets.map((target) =>
        updateShell(target, aliases).catch((error: unknown) =>
          this.logger.warn(`Couldn't update ${target.name}: ${String(error)}`),
        ),
      ),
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

async function requireScriptFile({ command, isScript }: TAlias): Promise<void> {
  if (isScript && !(await pathExists(command))) {
    throw new BadRequestException(`There's no script at ${command}.`);
  }
}

// PowerShell ignores case, so GS and gs would replace each other there.
function requireFreeName(aliases: TAlias[], name: string): void {
  const isTaken = aliases.some(
    (alias) => alias.name.toLowerCase() === name.toLowerCase(),
  );
  if (isTaken) {
    throw new ConflictException(`You already have a command named ${name}.`);
  }
}

function withoutAlias(aliases: TAlias[], name: string): TAlias[] {
  const others = aliases.filter((alias) => alias.name !== name);
  if (others.length === aliases.length) {
    throw new NotFoundException('This command was not found.');
  }
  return others;
}
