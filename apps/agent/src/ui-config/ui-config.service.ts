import {
  uiConfigSchema,
  type TChangeUiWithAi,
  type TTerminalSession,
  type TUiConfigState,
} from '@dcc/shared';
import {
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { watch, type FSWatcher } from 'node:fs';
import { rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { BehaviorSubject } from 'rxjs';
import { z } from 'zod';
import { AgentTerminalsService } from '../agent-terminals/agent-terminals.service.js';
import { readText, writeText } from '../common/text-file.js';
import { describeUiTask, UI_GUIDE } from './ui-config.guide.js';
import { parseUiConfig } from './ui-config.parse.js';

const FOLDER = join(homedir(), '.dcc', 'ui');
const CONFIG_NAME = 'ui.json';
const CONFIG_FILE = join(FOLDER, CONFIG_NAME);
const ERROR_FILE = join(FOLDER, 'ui.error');
const RELOAD_DELAY_MS = 150;

@Injectable()
export class UiConfigService implements OnModuleInit, OnModuleDestroy {
  readonly state$ = new BehaviorSubject<TUiConfigState>({
    config: {},
    error: null,
    folder: FOLDER,
  });

  private readonly logger = new Logger(UiConfigService.name);
  private watcher?: FSWatcher;
  private reloadTimer?: NodeJS.Timeout;

  constructor(private readonly terminals: AgentTerminalsService) {}

  changeWithAi({
    request,
    ...choice
  }: TChangeUiWithAi): Promise<TTerminalSession> {
    return this.terminals.startWithTaskInFolder(
      FOLDER,
      'Make DCC yours',
      choice,
      describeUiTask(request),
    );
  }

  async onModuleInit(): Promise<void> {
    try {
      await writeText(join(FOLDER, 'AGENTS.md'), UI_GUIDE);
      await writeText(
        join(FOLDER, 'ui.schema.json'),
        `${JSON.stringify(z.toJSONSchema(uiConfigSchema), null, 2)}\n`,
      );
      await createConfigFile();
      await this.reload();

      this.watcher = watch(FOLDER, (_, name) => {
        if (name === null || name === CONFIG_NAME) this.scheduleReload();
      }).on('error', (error) => this.logger.warn(error));
    } catch (error) {
      this.logger.warn(`Couldn't set up ${FOLDER}: ${String(error)}`);
    }
  }

  onModuleDestroy(): void {
    clearTimeout(this.reloadTimer);
    this.watcher?.close();
  }

  // One save can fire several events, some while the file is still half written.
  private scheduleReload(): void {
    clearTimeout(this.reloadTimer);
    this.reloadTimer = setTimeout(() => {
      this.reload().catch((error: unknown) => this.logger.warn(error));
    }, RELOAD_DELAY_MS);
  }

  private async reload(): Promise<void> {
    const { config, error } = parseUiConfig(
      (await readText(CONFIG_FILE)) ?? '{}',
    );
    this.state$.next({
      config: config ?? this.state$.value.config,
      error,
      folder: FOLDER,
    });

    if (error) await writeText(ERROR_FILE, `${error}\n`);
    else await rm(ERROR_FILE, { force: true });
  }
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
