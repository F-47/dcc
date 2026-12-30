import type { TEnvFile, TEnvFileText, TEnvValue } from '@deveye/shared';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { parse } from 'dotenv';
import { glob, readdir, readFile } from 'node:fs/promises';
import { posix } from 'node:path';
import { isMissingPath, nullIfMissing } from '../common/file-checks.js';
import {
  resolveRepositoryFile,
  type TRepositoryFile,
} from '../common/repository-file.js';
import { writeText } from '../common/text-file.js';
import { ProjectsService } from '../projects/projects.service.js';
import {
  ENV_EXAMPLE_NAMES,
  isEnvFileName,
  setEnvValue,
} from './env-file-text.js';

const ENV_FILE_PATTERNS = ['.env*', '*/.env*', '*/*/.env*', '*/*/*/.env*'];

@Injectable()
export class EnvFilesService {
  constructor(private readonly projectsService: ProjectsService) {}

  async list(projectId: number): Promise<TEnvFile[]> {
    const { path: root, packages } =
      await this.projectsService.findOne(projectId);
    const folders = new Set(['.', ...packages.map(({ path }) => path)]);
    for (const folder of await findEnvFolders(root)) folders.add(folder);
    const files = await Promise.all(
      [...folders].map((folder) => this.readFolder(root, folder)),
    );

    return files.flat();
  }

  async readText(projectId: number, path: string): Promise<TEnvFileText> {
    const { path: root } = await this.projectsService.findOne(projectId);
    const file = await resolveEnvFile(root, path);

    return { text: await readFile(file.absolute, 'utf8') };
  }

  async readValue(
    projectId: number,
    path: string,
    key: string,
  ): Promise<TEnvValue> {
    const { path: root } = await this.projectsService.findOne(projectId);
    const values = parse(
      await readFile((await resolveEnvFile(root, path)).absolute),
    );

    if (!Object.hasOwn(values, key)) {
      throw new NotFoundException(`${key} is not set in ${path}.`);
    }

    return { value: values[key] };
  }

  async setValue(
    projectId: number,
    path: string,
    key: string,
    value: string,
  ): Promise<TEnvFile> {
    const { path: root } = await this.projectsService.findOne(projectId);
    const file = await resolveEnvFile(root, path);
    const text = await readFile(file.absolute, 'utf8');
    await writeText(file.absolute, setEnvValue(text, key, value));

    const folder = posix.dirname(file.relative);
    const files = await this.readFolder(root, folder);

    return files.find((entry) => entry.path === file.relative)!;
  }

  private async readFolder(root: string, folder: string): Promise<TEnvFile[]> {
    const entries =
      (await readdir(posix.join(root, folder), { withFileTypes: true }).catch(
        nullIfMissing,
      )) ?? [];
    const names = entries
      .filter((entry) => entry.isFile())
      .map(({ name }) => name);
    const exampleName = ENV_EXAMPLE_NAMES.find((name) => names.includes(name));
    const examplePath = exampleName ? posix.join(folder, exampleName) : null;
    const example = examplePath ? await readEnvKeys(root, examplePath) : null;

    const files = await Promise.all(
      names
        .filter(isEnvFileName)
        .sort()
        .map((name) =>
          describeEnvFile(root, posix.join(folder, name), examplePath, example),
        ),
    );

    return files.filter((file) => file !== null);
  }
}

async function findEnvFolders(root: string): Promise<string[]> {
  const files = glob(ENV_FILE_PATTERNS, {
    cwd: root,
    exclude: (name) => /(^|[\\/])(node_modules|\.git)$/.test(name),
  });
  const folders: string[] = [];
  for await (const file of files) {
    folders.push(posix.dirname(file.replaceAll('\\', '/')));
  }

  return folders.sort();
}

async function describeEnvFile(
  root: string,
  path: string,
  examplePath: string | null,
  example: Record<string, string> | null,
): Promise<TEnvFile | null> {
  const values = await readEnvKeys(root, path);
  if (!values) return null;

  return {
    path,
    examplePath,
    keys: Object.entries(values).map(([key, value]) => ({
      key,
      isEmpty: value === '',
    })),
    missingKeys: Object.keys(example ?? {}).filter(
      (key) => !Object.hasOwn(values, key),
    ),
  };
}

async function resolveEnvFile(
  root: string,
  path: string,
): Promise<TRepositoryFile> {
  const file = await resolveRepositoryFile(root, path);

  if (!isEnvFileName(posix.basename(file.relative))) {
    throw new BadRequestException('Only .env files can be opened here.');
  }

  return file;
}

// A link leading out of the project, or a file deleted meanwhile, is left out of the list.
async function readEnvKeys(root: string, path: string) {
  try {
    const file = await resolveRepositoryFile(root, path);
    return parse(await readFile(file.absolute));
  } catch (error) {
    if (
      error instanceof BadRequestException ||
      error instanceof NotFoundException ||
      isMissingPath(error)
    ) {
      return null;
    }
    throw error;
  }
}
