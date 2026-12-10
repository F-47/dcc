import { AI_TOOL_NAMES, type TAiTool, type TAiToolId } from '@dcc/shared';
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { homedir } from 'node:os';
import { openTerminal } from '../common/terminal.js';
import { findAiTools } from './installed-ai-tools.js';
import { installFor, KNOWN_AI_TOOLS } from './known-ai-tools.js';

@Injectable()
export class AiToolsService {
  findAll(): Promise<TAiTool[]> {
    return findAiTools();
  }

  async open(id: TAiToolId): Promise<void> {
    const tool = (await findAiTools()).find((found) => found.id === id);

    if (!tool?.installed) {
      throw new NotFoundException(`${AI_TOOL_NAMES[id]} isn't installed`);
    }

    await openTerminal(homedir(), tool.command);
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
}
