import { type INestApplicationContext, Logger } from '@nestjs/common';
import { lstat, rm, symlink } from 'node:fs/promises';
import { nullIfMissing, pathExists } from '../common/file-checks.js';
import { GitConfigService } from '../git/git-config.service.js';
import { devEyeKeyDirectory } from '../git-ssh-keys/keys/ssh-key.directory.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { MOVING_FILE, OLD_KEY_FOLDER, withNewNames } from './old-names.js';

const logger = new Logger('MoveOldData');

// Every DevEye database is asked at each start, because one computer can have more than one.
export async function moveOldProjects(
  app: INestApplicationContext,
): Promise<void> {
  const prisma = app.get(PrismaService);
  const isKeyMoved = await renameKeyPaths(prisma);
  const oldKeys = await lstat(OLD_KEY_FOLDER).catch(nullIfMissing);
  const hasLink = oldKeys?.isSymbolicLink() ?? false;
  if (!isKeyMoved && !hasLink && !(await pathExists(MOVING_FILE))) return;

  const projects = await prisma.project.findMany({
    select: { path: true, gitAccount: { select: { sshKeyPath: true } } },
  });
  const gitConfig = app.get(GitConfigService);
  let isWaiting = false;

  for (const { path, gitAccount } of projects) {
    const isMoved = await renameInProject(gitConfig, path);
    if (!isMoved && gitAccount?.sshKeyPath) isWaiting = true;
  }

  // A project on a drive that isn't connected now still finds its key through the old name.
  if (isWaiting && !oldKeys) {
    await symlink(devEyeKeyDirectory(), OLD_KEY_FOLDER, 'junction');
  } else if (!isWaiting && hasLink) {
    await rm(OLD_KEY_FOLDER);
  }
  await rm(MOVING_FILE, { force: true });
}

async function renameKeyPaths(prisma: PrismaService): Promise<boolean> {
  const accounts = await prisma.gitAccount.findMany({
    select: { id: true, sshKeyPath: true },
  });
  const servers = await prisma.sshServer.findMany({
    select: { id: true, keyPath: true },
  });
  const oldAccounts = accounts.filter(({ sshKeyPath }) => isOld(sshKeyPath));
  const oldServers = servers.filter(({ keyPath }) => isOld(keyPath));

  await prisma.$transaction([
    ...oldAccounts.map(({ id, sshKeyPath }) =>
      prisma.gitAccount.update({
        where: { id },
        data: { sshKeyPath: withNewNames(sshKeyPath ?? '') },
      }),
    ),
    ...oldServers.map(({ id, keyPath }) =>
      prisma.sshServer.update({
        where: { id },
        data: { keyPath: withNewNames(keyPath ?? '') },
      }),
    ),
  ]);

  return oldAccounts.length > 0;
}

function isOld(path: string | null): boolean {
  return path !== null && withNewNames(path) !== path;
}

async function renameInProject(
  gitConfig: GitConfigService,
  path: string,
): Promise<boolean> {
  try {
    if ((await gitConfig.findStore(path)) === null) return false;

    await gitConfig.renameOldSettings(path, withNewNames);
    return true;
  } catch (error) {
    logger.warn(
      `Couldn't update the Git settings of ${path}: ${String(error)}`,
    );
    return false;
  }
}
