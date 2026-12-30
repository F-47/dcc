import {
  FILE_CONTENT_MAX_BYTES,
  type TFileContent,
  type TFileEntry,
  type TFilePaths,
} from '@deveye/shared';
import {
  BadRequestException,
  Injectable,
  PayloadTooLargeException,
  StreamableFile,
} from '@nestjs/common';
import { createReadStream } from 'node:fs';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname } from 'node:path';
import { openPath } from '../common/open-path.js';
import {
  resolveRepositoryDirectory,
  resolveRepositoryFile,
} from '../common/repository-file.js';
import { GitCommands } from '../git/git.commands.js';
import { GitService } from '../git/git.service.js';
import {
  entriesUnder,
  listFolderPaths,
  listGitPaths,
  readFolder,
  withLinkedFolders,
} from './project-paths.js';

const IMAGE_MAX_BYTES = 10 * 1024 * 1024;
const BINARY_SNIFF_BYTES = 8000;
const LISTING_REUSE_MS = 2_000;
const IMAGE_TYPES: Record<string, string> = {
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
};

@Injectable()
export class FilesService {
  private readonly listings = new Map<
    string,
    { paths: Promise<TFilePaths>; expiresAt: number }
  >();

  constructor(
    private readonly gitService: GitService,
    private readonly gitCommands: GitCommands,
  ) {}

  async listFolder(projectId: number, dir: string): Promise<TFileEntry[]> {
    const root = await this.gitService.getProjectPath(projectId);
    await resolveRepositoryDirectory(root, dir);

    const entries = (await this.gitService.isGitRepository(root))
      ? entriesUnder((await this.listRepository(root)).paths, dir)
      : [];

    // Git lists nothing below a linked folder or a submodule, so those are read from the disk.
    return withLinkedFolders(
      root,
      entries.length > 0 ? entries : await readFolder(root, dir),
    );
  }

  async listPaths(projectId: number): Promise<TFilePaths> {
    const root = await this.gitService.getProjectPath(projectId);

    return (await this.gitService.isGitRepository(root))
      ? this.listRepository(root)
      : listFolderPaths(root);
  }

  // Opening a nested file asks for each of its folders in turn, and they all come from the same listing.
  private listRepository(root: string): Promise<TFilePaths> {
    const known = this.listings.get(root);

    if (known && known.expiresAt > Date.now()) return known.paths;

    const paths = listGitPaths(this.gitCommands, root);

    this.listings.set(root, {
      paths,
      expiresAt: Date.now() + LISTING_REUSE_MS,
    });
    paths.catch(() => this.listings.delete(root));

    return paths;
  }

  async readContent(projectId: number, path: string): Promise<TFileContent> {
    const root = await this.gitService.getProjectPath(projectId);
    const file = await resolveRepositoryFile(root, path);
    const { size } = await stat(file.absolute);
    const base = { path: file.relative, size };

    if (size > FILE_CONTENT_MAX_BYTES) return { ...base, kind: 'too-large' };

    const bytes = await readFile(file.absolute);

    if (bytes.subarray(0, BINARY_SNIFF_BYTES).includes(0)) {
      return { ...base, kind: 'binary' };
    }

    return { ...base, kind: 'text', text: bytes.toString('utf8') };
  }

  async openFolder(projectId: number, path: string): Promise<void> {
    const root = await this.gitService.getProjectPath(projectId);
    const file = await resolveRepositoryFile(root, path);

    await openPath(dirname(file.absolute));
  }

  async openImage(projectId: number, path: string): Promise<StreamableFile> {
    const root = await this.gitService.getProjectPath(projectId);
    const file = await resolveRepositoryFile(root, path);
    const type = IMAGE_TYPES[extname(file.relative).toLowerCase()];

    if (!type) throw new BadRequestException('The file is not an image.');

    const { size } = await stat(file.absolute);

    if (size > IMAGE_MAX_BYTES) {
      throw new PayloadTooLargeException('The image is too large to preview.');
    }

    return new StreamableFile(createReadStream(file.absolute), {
      type,
      length: size,
    });
  }
}
