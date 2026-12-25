import type { TSshServer, TSshServerPayload } from '@dcc/shared';
import { BadRequestException, Injectable } from '@nestjs/common';
import { stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { PrismaService } from '../prisma/prisma.service.js';
import { isLocalAbsolutePath } from '../projects/project-path.js';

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
  constructor(private readonly prisma: PrismaService) {}

  findAll(): Promise<TSshServer[]> {
    return this.prisma.sshServer.findMany({
      select: serverFields,
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
  }

  async create(data: TSshServerPayload): Promise<TSshServer> {
    return this.prisma.sshServer.create({
      data: await withFullKeyPath(data),
      select: serverFields,
    });
  }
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
