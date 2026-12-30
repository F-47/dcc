import type { TMcpAccess } from '@deveye/shared';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { DATA_FOLDER } from '../common/data-folder.js';
import { readText, writeText } from '../common/text-file.js';

const TOKEN_FILE = join(DATA_FOLDER, 'mcp-token');

const digestOf = (text: string) => createHash('sha256').update(text).digest();

@Injectable()
export class McpAccessService {
  constructor(private readonly config: ConfigService) {}

  async find(): Promise<TMcpAccess> {
    return {
      url: `http://127.0.0.1:${this.config.getOrThrow<number>('port')}/api/mcp`,
      token: (await readText(TOKEN_FILE)) || null,
    };
  }

  async turnOn(): Promise<TMcpAccess> {
    const access = await this.find();
    if (access.token) return access;

    await writeText(TOKEN_FILE, randomBytes(32).toString('hex'), 0o600);
    return this.find();
  }

  async turnOff(): Promise<TMcpAccess> {
    await rm(TOKEN_FILE, { force: true });
    return this.find();
  }

  async check(authorization = ''): Promise<void> {
    const { token } = await this.find();

    if (
      !token ||
      !timingSafeEqual(digestOf(authorization), digestOf(`Bearer ${token}`))
    ) {
      throw new UnauthorizedException(
        "DevEye's MCP server is off or the token is wrong. Check the MCP servers page in DevEye.",
      );
    }
  }
}
