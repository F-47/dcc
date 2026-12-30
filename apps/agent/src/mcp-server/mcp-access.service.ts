import type { TAiToolId, TMcpAccess } from '@deveye/shared';
import {
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { DATA_FOLDER } from '../common/data-folder.js';
import { readText, writeText } from '../common/text-file.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  connectTool,
  disconnectTool,
  findConnectedTools,
} from './mcp-clients.js';

const TOKEN_FILE = join(DATA_FOLDER, 'mcp-token');
const LOOK_ONLY_KEY = 'mcp-look-only';

const digestOf = (text: string) => createHash('sha256').update(text).digest();

@Injectable()
export class McpAccessService {
  private readonly logger = new Logger(McpAccessService.name);

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  async find(): Promise<TMcpAccess> {
    const { url } = this;
    const token = await this.readToken();

    return {
      url,
      token,
      isLookOnly: await this.isLookOnly(),
      connectedTools: token ? await findConnectedTools({ url, token }) : [],
    };
  }

  async turnOn(): Promise<TMcpAccess> {
    if (!(await this.readToken())) {
      await writeText(TOKEN_FILE, randomBytes(32).toString('hex'), 0o600);
    }

    return this.find();
  }

  async turnOff(): Promise<TMcpAccess> {
    const { connectedTools } = await this.find();
    await rm(TOKEN_FILE, { force: true });

    for (const tool of connectedTools) {
      await disconnectTool(tool).catch((error: Error) =>
        this.logger.warn(`${tool} still lists DevEye: ${error.message}`),
      );
    }

    return this.find();
  }

  async connect(tool: TAiToolId): Promise<TMcpAccess> {
    const token = await this.readToken();
    if (!token) throw new ConflictException('Turn on the MCP server first.');

    await connectTool(tool, { url: this.url, token });
    return this.find();
  }

  async disconnect(tool: TAiToolId): Promise<TMcpAccess> {
    await disconnectTool(tool);
    return this.find();
  }

  async setLookOnly(isLookOnly: boolean): Promise<TMcpAccess> {
    const value = String(isLookOnly);
    await this.prisma.setting.upsert({
      where: { key: LOOK_ONLY_KEY },
      create: { key: LOOK_ONLY_KEY, value },
      update: { value },
    });

    return this.find();
  }

  async isLookOnly(): Promise<boolean> {
    const setting = await this.prisma.setting.findUnique({
      where: { key: LOOK_ONLY_KEY },
    });

    return setting?.value === 'true';
  }

  async check(authorization = ''): Promise<void> {
    const token = await this.readToken();

    if (
      !token ||
      !timingSafeEqual(digestOf(authorization), digestOf(`Bearer ${token}`))
    ) {
      throw new UnauthorizedException(
        "DevEye's MCP server is off or the token is wrong. Check the MCP servers page in DevEye.",
      );
    }
  }

  private get url(): string {
    return `http://127.0.0.1:${this.config.getOrThrow<number>('port')}/api/mcp`;
  }

  private async readToken(): Promise<string | null> {
    return (await readText(TOKEN_FILE)) || null;
  }
}
