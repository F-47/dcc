import {
  PREVIOUS_LOOK,
  uiConfigSchema,
  type TChangeUiWithAi,
  type TTerminalSession,
  type TUiConfig,
  type TUiConfigState,
} from '@deveye/shared';
import {
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { watch, type FSWatcher } from 'node:fs';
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
const RELOAD_DELAY_MS = 150;

@Injectable()
export class UiConfigService implements OnModuleInit, OnModuleDestroy {
  readonly state$ = new BehaviorSubject<TUiConfigState>({
    config: {},
    css: '',
    error: null,
    folder: FOLDER,
    looks: [],
  });

  private readonly logger = new Logger(UiConfigService.name);
  private watcher?: FSWatcher;
  private looksWatcher?: FSWatcher;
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

  async onModuleInit(): Promise<void> {
    try {
      await writeText(join(FOLDER, 'AGENTS.md'), UI_GUIDE);
      await writeText(
        join(FOLDER, 'ui.schema.json'),
        `${JSON.stringify(z.toJSONSchema(uiConfigSchema), null, 2)}\n`,
      );
      await mkdir(LOOKS_FOLDER, { recursive: true });
      await createConfigFile();

      // Two watchers, because Node's recursive one can crash the process on Linux.
      this.watcher = watch(FOLDER, (_, name) => {
        if (!name || name === LOOKS_NAME) this.watchLooks();
        if (!name || [CONFIG_NAME, CSS_NAME, LOOKS_NAME].includes(name)) {
          this.scheduleReload();
        }
      }).on('error', (error) => this.logger.warn(error));
      this.watchLooks();

      // After the watcher, so a ui.json that can't be read now is picked up once it can.
      await this.reload();
    } catch (error) {
      this.logger.warn(`Couldn't set up ${FOLDER}: ${String(error)}`);
    }
  }

  onModuleDestroy(): void {
    clearTimeout(this.reloadTimer);
    this.watcher?.close();
    this.looksWatcher?.close();
  }

  // A deleted folder that comes back needs a new watcher.
  private watchLooks(): void {
    this.looksWatcher?.close();

    try {
      this.looksWatcher = watch(LOOKS_FOLDER, () => this.scheduleReload()).on(
        'error',
        (error) => this.logger.warn(error),
      );
    } catch (error) {
      this.looksWatcher = undefined;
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
    this.state$.next({
      config,
      css,
      error: errors.join('\n') || null,
      folder: FOLDER,
      looks,
    });

    await writeMistakes(ERROR_FILE, errors);
    await writeMistakes(LOOKS_ERROR_FILE, mistakes);
  }
}

function writeMistakes(file: string, mistakes: string[]): Promise<void> {
  return mistakes.length > 0
    ? writeText(file, `${mistakes.join('\n')}\n`)
    : rm(file, { force: true });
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
