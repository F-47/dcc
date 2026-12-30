import type {
  TSshConfigHost,
  TSshServer,
  TSshServerPayload,
  TTerminalSession,
} from '@deveye/shared';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { AgentTerminalsService } from '../agent-terminals/agent-terminals.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { isLocalAbsolutePath } from '../projects/project-path.js';
import {
  findSshConfigHosts,
  findSshConfigUsername,
} from './ssh-config-hosts.js';
import { SshPromptsService } from './ssh-prompts.service.js';

const serverFields = {
  id: true,
  name: true,
  host: true,
  port: true,
  username: true,
  keyPath: true,
} as const;

@Injectable()
export class SshServersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly terminalsService: AgentTerminalsService,
    private readonly promptsService: SshPromptsService,
  ) {}

  findAll(): Promise<TSshServer[]> {
    return this.prisma.sshServer.findMany({
      select: serverFields,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }

  findConfigHosts(): Promise<string[]> {
    return findSshConfigHosts();
  }

  async findConfigHost(host: string): Promise<TSshConfigHost> {
    const hosts = await findSshConfigHosts();
    if (!hosts.includes(host)) {
      throw new NotFoundException('This host is not in your SSH config.');
    }

    try {
      return { host, username: await findSshConfigUsername(host) };
    } catch {
      throw new ConflictException(
        `SSH couldn't read this host. Run "ssh -G ${host}" in a terminal to see why.`,
      );
    }
  }

  async create(data: TSshServerPayload): Promise<TSshServer> {
    return this.prisma.sshServer.create({
      data: await withFullKeyPath(data),
      select: serverFields,
    });
  }

  async update(id: number, data: TSshServerPayload): Promise<TSshServer> {
    await this.findOne(id);

    const server = await this.prisma.sshServer.update({
      where: { id },
      data: await withFullKeyPath(data),
      select: serverFields,
    });
    this.promptsService.forget(id);

    return server;
  }

  async remove(id: number): Promise<void> {
    await this.findOne(id);
    await this.prisma.sshServer.delete({ where: { id } });
    this.promptsService.forget(id);
  }

  async connect(id: number): Promise<TTerminalSession> {
    const server = await this.findOne(id);
    if (server.keyPath) await requireKeyFile(server.keyPath);

    return this.terminalsService.startSsh(
      server,
      sshArgs(server),
      await this.promptsService.launchEnv(),
    );
  }

  private async findOne(id: number): Promise<TSshServer> {
    const server = await this.prisma.sshServer.findUnique({
      where: { id },
      select: serverFields,
    });
    if (!server) throw new NotFoundException('This server was not found.');

    return server;
  }
}

function sshArgs({ host, port, username, keyPath }: TSshServer): string[] {
  return [
    ...(port ? ['-p', String(port)] : []),
    ...(keyPath ? ['-i', keyPath, '-o', 'IdentitiesOnly=yes'] : []),
    '-l',
    username,
    '--',
    host,
  ];
}

async function withFullKeyPath(
  data: TSshServerPayload,
): Promise<TSshServerPayload> {
  if (!data.keyPath) return data;

  const keyPath = data.keyPath.replace(/^~(?=[\\/])/, () => homedir());
  await requireKeyFile(keyPath);

  return { ...data, keyPath };
}

async function requireKeyFile(path: string): Promise<void> {
  if (!isLocalAbsolutePath(path)) {
    throw new BadRequestException(
      'Enter the full path of a key file on this computer.',
    );
  }
  if (path.endsWith('.pub')) {
    throw new BadRequestException(
      'This is the public key. Choose the private one, without .pub.',
    );
  }

  const isFile = await stat(path).then(
    (file) => file.isFile(),
    () => false,
  );
  if (!isFile) throw new BadRequestException(`No key file at ${path}.`);
}
