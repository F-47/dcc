import {
  PREVIOUS_LOOK,
  uiConfigSchema,
  type TChangeUiWithAi,
  type TModPlace,
  type TTerminalSession,
  type TUiConfig,
  type TUiConfigState,
  type TUiMod,
} from '@deveye/shared';
import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { readdirSync, watch, type FSWatcher } from 'node:fs';
import { copyFile, mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { BehaviorSubject } from 'rxjs';
import { z } from 'zod';
import { AgentTerminalsService } from '../agent-terminals/agent-terminals.service.js';
import { DATA_FOLDER } from '../common/data-folder.js';
import { errorCodeOf } from '../common/file-checks.js';
import { readText, writeText } from '../common/text-file.js';
import { describeUiTask, UI_GUIDE } from './ui-config.guide.js';
import { parseUiConfig } from './ui-config.parse.js';
import { MODS_GUIDE } from './ui-mods.guide.js';
import { findMods, readModHtml, removeMod } from './ui-mods.js';
import { findCssMistake } from './ui-css.js';
import {
  findLooks,
  lookOf,
  readLook,
  removeLook,
  toJson,
  writeCss,
  writeLook,
} from './ui-looks.js';

const FOLDER = join(DATA_FOLDER, 'ui');
const CONFIG_NAME = 'ui.json';
const CONFIG_FILE = join(FOLDER, CONFIG_NAME);
const BROKEN_CONFIG_FILE = join(FOLDER, 'ui.broken.json');
const CSS_NAME = 'ui.css';
const CSS_FILE = join(FOLDER, CSS_NAME);
const BROKEN_CSS_FILE = join(FOLDER, 'ui.broken.css');
const ERROR_FILE = join(FOLDER, 'ui.error');
const LOOKS_NAME = 'looks';
const LOOKS_FOLDER = join(FOLDER, LOOKS_NAME);
const LOOKS_ERROR_FILE = join(FOLDER, 'looks.error');
const MODS_NAME = 'mods';
const MODS_FOLDER = join(FOLDER, MODS_NAME);
const MODS_ERROR_FILE = join(FOLDER, 'mods.error');
const RELOAD_DELAY_MS = 150;

@Injectable()
export class UiConfigService implements OnModuleInit, OnModuleDestroy {
  readonly state$ = new BehaviorSubject<TUiConfigState>({
    config: {},
    css: '',
    error: null,
    folder: FOLDER,
    looks: [],
    mods: [],
  });

  private readonly logger = new Logger(UiConfigService.name);
  private watcher?: FSWatcher;
  private innerWatchers: FSWatcher[] = [];
  private reloadTimer?: NodeJS.Timeout;

  constructor(private readonly terminals: AgentTerminalsService) {}

  changeWithAi({
    request,
    ...choice
  }: TChangeUiWithAi): Promise<TTerminalSession> {
    return this.terminals.startWithTaskInFolder(
      FOLDER,
      'Make DevEye yours',
      choice,
      describeUiTask(request),
    );
  }

  async saveLook(name: string): Promise<void> {
    const config = await this.readConfig();
    if (this.findLook(name)) {
      throw new ConflictException(`You already have a look named ${name}.`);
    }

    await writeLook(LOOKS_FOLDER, name, config, await this.readCss());
    await this.reload();
  }

  async applyLook(name: string | null): Promise<void> {
    // Going back to DevEye's own look has to work with broken files too.
    if (name === null) await this.setBrokenFilesAside();

    const { commands, shortcuts, ...config } = await this.readConfig();
    const css = await this.readCss();
    const next =
      name === null
        ? { look: {}, css: '' }
        : await readLook(LOOKS_FOLDER, name);
    if (!next) {
      throw new NotFoundException(`The look ${name} is gone or has a mistake.`);
    }

    const { looks } = await findLooks(LOOKS_FOLDER, config, css);
    const isUnsaved =
      (css !== '' || Object.keys(lookOf(config)).length > 0) &&
      !looks.some(({ isActive }) => isActive);
    if (isUnsaved) await writeLook(LOOKS_FOLDER, PREVIOUS_LOOK, config, css);

    await writeCss(CSS_FILE, next.css);
    await writeText(
      CONFIG_FILE,
      toJson({
        $schema: './ui.schema.json',
        ...next.look,
        commands,
        shortcuts,
      }),
    );
    await this.reload();
  }

  async removeLook(name: string): Promise<void> {
    await removeLook(LOOKS_FOLDER, name);
    await this.reload();
  }

  async readMod(id: string): Promise<{ html: string; place: TModPlace }> {
    const mod = this.state$.value.mods.find((other) => other.id === id);
    const html = mod ? await readModHtml(MODS_FOLDER, id) : null;
    if (!mod || html === null) throw new NotFoundException('This mod is gone.');
    return { html, place: mod.place };
  }

  async removeMod(id: string): Promise<void> {
    await removeMod(MODS_FOLDER, id);
    await this.reload();
  }

  async onModuleInit(): Promise<void> {
    try {
      await writeText(join(FOLDER, 'AGENTS.md'), UI_GUIDE);
      await writeText(join(FOLDER, 'MODS.md'), MODS_GUIDE);
      await writeText(
        join(FOLDER, 'ui.schema.json'),
        `${JSON.stringify(z.toJSONSchema(uiConfigSchema), null, 2)}\n`,
      );
      await createFolders();
      await createConfigFile();

      // One watcher for each folder, because Node's recursive one can crash the process on Linux.
      this.watcher = watch(FOLDER, (_, name) => {
        if (!name || [LOOKS_NAME, MODS_NAME].includes(name)) this.watchInside();
        if (
          !name ||
          [CONFIG_NAME, CSS_NAME, LOOKS_NAME, MODS_NAME].includes(name)
        ) {
          this.scheduleReload();
        }
      }).on('error', (error) => this.logger.warn(error));
      this.watchInside();

      // After the watcher, so a ui.json that can't be read now is picked up once it can.
      await this.reload();
    } catch (error) {
      this.logger.warn(`Couldn't set up ${FOLDER}: ${String(error)}`);
    }
  }

  onModuleDestroy(): void {
    clearTimeout(this.reloadTimer);
    this.watcher?.close();
    this.innerWatchers.forEach((watcher) => watcher.close());
  }

  // A new folder, or a deleted one that comes back, needs a new watcher.
  private watchInside(): void {
    this.innerWatchers.forEach((watcher) => watcher.close());
    this.innerWatchers = [];
    const reload = () => this.scheduleReload();

    this.watchFolder(LOOKS_FOLDER, reload);
    this.watchFolder(MODS_FOLDER, () => {
      this.watchInside();
      reload();
    });
    for (const id of foldersIn(MODS_FOLDER)) {
      this.watchFolder(join(MODS_FOLDER, id), reload);
    }
  }

  private watchFolder(folder: string, onChange: () => void): void {
    try {
      // Windows reports a deleted folder as an error of its watcher.
      this.innerWatchers.push(watch(folder, onChange).on('error', onChange));
    } catch (error) {
      if (errorCodeOf(error) !== 'ENOENT') this.logger.warn(error);
    }
  }

  // One save can fire several events, some while the file is still half written.
  private scheduleReload(): void {
    clearTimeout(this.reloadTimer);
    this.reloadTimer = setTimeout(() => {
      this.reload().catch((error: unknown) => this.logger.warn(error));
    }, RELOAD_DELAY_MS);
  }

  private findLook(name: string) {
    return this.state$.value.looks.find(
      (look) => look.name.toLowerCase() === name.toLowerCase(),
    );
  }

  private async readConfig(): Promise<TUiConfig> {
    const { config } = parseUiConfig((await readText(CONFIG_FILE)) ?? '{}');
    if (!config) {
      throw new ConflictException('Fix the mistake in ui.json first.');
    }
    return config;
  }

  private async readCss(): Promise<string> {
    const css = (await readText(CSS_FILE)) ?? '';
    if (findCssMistake(css)) {
      throw new ConflictException('Fix the mistake in ui.css first.');
    }
    return css;
  }

  private async setBrokenFilesAside(): Promise<void> {
    if (!parseUiConfig((await readText(CONFIG_FILE)) ?? '{}').config) {
      await copyFile(CONFIG_FILE, BROKEN_CONFIG_FILE);
      await writeText(CONFIG_FILE, toJson(this.state$.value.config));
    }
    if (findCssMistake((await readText(CSS_FILE)) ?? '')) {
      await copyFile(CSS_FILE, BROKEN_CSS_FILE);
      await writeCss(CSS_FILE, this.state$.value.css);
    }
  }

  private async reload(): Promise<void> {
    await createFolders();
    const last = this.state$.value;
    const parsed = parseUiConfig((await readText(CONFIG_FILE)) ?? '{}');
    const config = parsed.config ?? last.config;
    const savedCss = (await readText(CSS_FILE)) ?? '';
    const cssMistake = findCssMistake(savedCss);
    const css = cssMistake ? last.css : savedCss;
    const errors = [
      ...(parsed.error ? [`${CONFIG_NAME}: ${parsed.error}`] : []),
      ...(cssMistake ? [`${CSS_NAME}: ${cssMistake}`] : []),
    ];

    const { looks, mistakes } = await findLooks(LOOKS_FOLDER, config, css);
    const found = await findMods(MODS_FOLDER);
    found.mistakes.push(...findUnknownMods(config, found.mods));
    this.state$.next({
      config,
      css,
      error: errors.join('\n') || null,
      folder: FOLDER,
      looks,
      mods: found.mods,
    });

    await writeMistakes(ERROR_FILE, errors);
    await writeMistakes(LOOKS_ERROR_FILE, mistakes);
    await writeMistakes(MODS_ERROR_FILE, found.mistakes);
  }
}

function findUnknownMods({ layout, floating }: TUiConfig, mods: TUiMod[]) {
  const placed = [
    ...(layout ?? [])
      .flatMap(({ items }) => items)
      .filter((item) => item.startsWith('mod:'))
      .map((item) => item.slice('mod:'.length)),
    ...(floating ?? []).map(({ mod }) => mod),
  ];

  return [...new Set(placed)]
    .filter((id) => !mods.some((mod) => mod.id === id))
    .map((id) => `ui.json places the mod "${id}", but no mod like that works`);
}

function foldersIn(folder: string): string[] {
  try {
    return readdirSync(folder, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map(({ name }) => name);
  } catch {
    return [];
  }
}

function writeMistakes(file: string, mistakes: string[]): Promise<void> {
  return mistakes.length > 0
    ? writeText(file, `${mistakes.join('\n')}\n`)
    : rm(file, { force: true });
}

// Also after the user deleted one, because reading it would fail.
async function createFolders(): Promise<void> {
  await mkdir(LOOKS_FOLDER, { recursive: true });
  await mkdir(MODS_FOLDER, { recursive: true });
}

async function createConfigFile(): Promise<void> {
  try {
    await writeFile(CONFIG_FILE, '{\n  "$schema": "./ui.schema.json"\n}\n', {
      flag: 'wx',
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
  }
}
