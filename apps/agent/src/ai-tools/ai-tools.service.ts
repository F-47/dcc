import type { TAiTool, TAiToolId } from '@deveye/shared';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { homedir } from 'node:os';
import { openTerminal } from '../common/terminal.js';
import { findAiTools, findCommand } from './installed/installed-ai-tools.js';
import { installFor, KNOWN_AI_TOOLS } from './installed/known-ai-tools.js';
import { findUninstallCommand } from './installed/uninstall-command.js';

@Injectable()
export class AiToolsService {
  findAll(): Promise<TAiTool[]> {
    return findAiTools();
  }

  async install(id: TAiToolId): Promise<void> {
    const tool = KNOWN_AI_TOOLS.find((known) => known.id === id);

    if (!tool) throw new NotFoundException('Unknown AI tool');

    const detected = (await findAiTools()).find((found) => found.id === id);

    if (detected?.installed) {
      throw new ConflictException(`${tool.name} is already installed`);
    }

    await openTerminal(homedir(), installFor(tool).run);
  }

  async uninstall(id: TAiToolId): Promise<void> {
    const tool = KNOWN_AI_TOOLS.find((known) => known.id === id);

    if (!tool) throw new NotFoundException('Unknown AI tool');

    const path = await findCommand(tool.command);

    if (!path) throw new ConflictException(`${tool.name} isn't installed`);

    const uninstall = await findUninstallCommand(id, path);

    if (!uninstall) {
      throw new ConflictException(
        `DevEye can't tell how ${tool.name} was installed. Check its docs to uninstall it.`,
      );
    }

    await openTerminal(homedir(), uninstall.run);
  }
}
