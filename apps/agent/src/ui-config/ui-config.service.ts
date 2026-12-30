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
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { BehaviorSubject } from 'rxjs';
import { z } from 'zod';
import { AgentTerminalsService } from '../agent-terminals/agent-terminals.service.js';
import { DATA_FOLDER } from '../common/data-folder.js';
import { errorCodeOf } from '../common/file-checks.js';
import { readText, writeText } from '../common/text-file.js';
import { describeUiTask, UI_GUIDE } from './ui-config.guide.js';
import { parseUiConfig } from './ui-config.parse.js';
import {
  findLooks,
  lookOf,
  readLook,
  removeLook,
  toJson,
  writeLook,
} from './ui-looks.js';

const FOLDER = join(DATA_FOLDER, 'ui');
const CONFIG_NAME = 'ui.json';
const CONFIG_FILE = join(FOLDER, CONFIG_NAME);
const ERROR_FILE = join(FOLDER, 'ui.error');
const LOOKS_NAME = 'looks';
const LOOKS_FOLDER = join(FOLDER, LOOKS_NAME);
const LOOKS_ERROR_FILE = join(FOLDER, 'looks.error');
const RELOAD_DELAY_MS = 150;

@Injectable()
export class UiConfigService implements OnModuleInit, OnModuleDestroy {
  readonly state$ = new BehaviorSubject<TUiConfigState>({
    config: {},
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

    await writeLook(LOOKS_FOLDER, name, config);
    await this.reload();
  }

  async applyLook(name: string | null): Promise<void> {
    const { commands, shortcuts, ...config } = await this.readConfig();
    const look = name === null ? {} : await readLook(LOOKS_FOLDER, name);
    if (!look) throw new NotFoundException(`The look ${name} is gone.`);

    const { looks } = await findLooks(LOOKS_FOLDER, config);
    const isUnsaved =
      Object.keys(lookOf(config)).length > 0 &&
      !looks.some(({ isActive }) => isActive);
    if (isUnsaved) await writeLook(LOOKS_FOLDER, PREVIOUS_LOOK, config);

    await writeText(
      CONFIG_FILE,
      toJson({ $schema: './ui.schema.json', ...look, commands, shortcuts }),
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
        if (!name || name === CONFIG_NAME || name === LOOKS_NAME) {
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

  private async reload(): Promise<void> {
    const parsed = parseUiConfig((await readText(CONFIG_FILE)) ?? '{}');
    const config = parsed.config ?? this.state$.value.config;
    const { looks, mistakes } = await findLooks(LOOKS_FOLDER, config);
    this.state$.next({ config, error: parsed.error, folder: FOLDER, looks });

    await writeMistakes(ERROR_FILE, parsed.error ? [parsed.error] : []);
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
