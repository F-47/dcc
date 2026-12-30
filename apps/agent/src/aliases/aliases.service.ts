import {
  aliasesSchema,
  type TAlias,
  type TAliasOriginal,
  type TAliases,
  type TFoundAlias,
} from '@deveye/shared';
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
import {
  findMigrated,
  findOriginals,
  migrateAlias,
  restoreAlias,
} from './alias-migration.js';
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
    const [aliases, migrated, targets] = await Promise.all([
      readAliases(),
      findMigrated(),
      findShellTargets(),
    ]);
    const shells = await Promise.all(
      targets.map((target) => describeShell(target, aliases)),
    );

    return { aliases, migrated, shells };
  }

  findExisting(): Promise<TFoundAlias[]> {
    return findExistingAliases();
  }

  findOriginals(name: string): Promise<TAliasOriginal[]> {
    return findOriginals(name);
  }

  migrate(name: string): Promise<void> {
    return this.enqueue(async () =>
      migrateAlias(findAlias(await readAliases(), name), (alias) =>
        this.replace(name, alias),
      ),
    );
  }

  restore(name: string): Promise<void> {
    return this.enqueue(async () =>
      restoreAlias(findAlias(await readAliases(), name), (alias) =>
        this.replace(name, alias),
      ),
    );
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
    if (alias.name !== name && (await findMigrated()).includes(name)) {
      throw new ConflictException(
        `Restore your original ${name} before you rename it.`,
      );
    }
    return this.change((aliases) => {
      const others = withoutAlias(aliases, name);
      requireFreeName(others, alias.name);
      return [...others, alias];
    });
  }

  async remove(name: string): Promise<void> {
    if ((await findMigrated()).includes(name)) await this.restore(name);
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
    return this.enqueue(async () => this.save(edit(await readAliases())));
  }

  private async replace(name: string, alias: TAlias): Promise<void> {
    await this.save([...withoutAlias(await readAliases(), name), alias]);
  }

  private async save(aliases: TAlias[]): Promise<void> {
    const sorted = aliases.toSorted((a, b) => a.name.localeCompare(b.name));
    await writeText(ALIASES_FILE, `${JSON.stringify(sorted, null, 2)}\n`);
    await this.updateScripts(sorted);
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
      `Fix the mistake in ${ALIASES_FILE} first. DevEye can't read it.`,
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

function findAlias(aliases: TAlias[], name: string): TAlias {
  const alias = aliases.find((one) => one.name === name);
  if (!alias) throw new NotFoundException('This command was not found.');
  return alias;
}

function withoutAlias(aliases: TAlias[], name: string): TAlias[] {
  const others = aliases.filter((alias) => alias.name !== name);
  if (others.length === aliases.length) {
    throw new NotFoundException('This command was not found.');
  }
  return others;
}
