import { BadRequestException, Injectable } from '@nestjs/common';
import { readdir, stat } from 'node:fs/promises';
import type { TProjectAppChoice } from '@deveye/shared';
import { Prisma } from '../../../generated/prisma/client.js';
import {
  readPackageJson,
  type TPackageJson,
} from '../../common/package-json.js';
import { resolveRepositoryDirectory } from '../../common/repository-file.js';
import { isLocalAbsolutePath } from '../project-path.js';
import {
  countLanguageFiles,
  findSeparateApps,
  findWorkspacePackages,
  type TWorkspacePackageDirectory,
} from './folder-scan.js';
import {
  detectJvmStack,
  detectSharedGradleFramework,
  findGradleModules,
  NO_JVM_STACK,
  type TJvmStack,
} from './jvm-detection.js';
import {
  detectBuildTool,
  detectFramework,
  detectPackageManager,
  isMonorepo,
  pickMainLanguage,
} from './stack-detection.js';
import type {
  TDetectedPackage,
  TProjectStack,
} from './project-metadata.types.js';

@Injectable()
export class ProjectMetadataService {
  async save(
    projectId: number,
    stack: TProjectStack,
    tx: Prisma.TransactionClient,
  ) {
    const { packages, ...metadata } = stack;

    await tx.projectMetadata.upsert({
      where: { projectId },
      create: {
        projectId,
        ...metadata,
        lastScannedAt: new Date(),
      },
      update: {
        ...metadata,
        lastScannedAt: new Date(),
      },
    });

    await tx.projectPackage.deleteMany({ where: { projectId } });

    if (packages.length > 0) {
      await tx.projectPackage.createMany({
        data: packages.map((pkg) => ({ projectId, ...pkg })),
      });
    }

    return tx.projectMetadata.findUniqueOrThrow({
      where: { projectId },
    });
  }

  async detect(
    projectPath: string,
    choices: TProjectAppChoice[] = [],
  ): Promise<TProjectStack> {
    if (!isLocalAbsolutePath(projectPath)) {
      throw new BadRequestException(
        'Project path must be a full path on this computer, not a relative or network path',
      );
    }

    let entries: string[];

    try {
      const projectStats = await stat(projectPath);

      if (!projectStats.isDirectory()) {
        throw new BadRequestException('Project path is not a directory');
      }

      entries = await readdir(projectPath);
    } catch (error) {
      if (error instanceof BadRequestException) throw error;

      throw new BadRequestException(
        'Project directory does not exist or cannot be accessed',
      );
    }

    const files = new Set(entries);
    const packageJson = await this.readPackageJson(projectPath);

    const dependencies = {
      ...packageJson?.dependencies,
      ...packageJson?.devDependencies,
    };

    const packageManager = detectPackageManager(packageJson, files);
    const jvm = await detectJvmStack(projectPath);
    const framework = detectFramework(dependencies) ?? jvm.framework;
    const buildTool = detectBuildTool(dependencies, framework) ?? jvm.buildTool;

    const gradleModules = await findGradleModules(projectPath);
    const hasWorkspaces = isMonorepo(files, packageJson);
    const detected = hasWorkspaces
      ? await findWorkspacePackages(projectPath)
      : await findSeparateApps(projectPath, files, gradleModules);
    const directories = await applyChoices(projectPath, detected, choices);
    const hiddenPaths = choices
      .filter(({ isHidden }) => isHidden)
      .map(({ path }) => path);

    if (!hasWorkspaces && directories.length === 0) {
      return {
        packageManager,
        framework,
        language: pickMainLanguage(
          await countLanguageFiles(projectPath, new Set(hiddenPaths)),
          files,
          dependencies,
        ),
        buildTool,
        isMonorepo: false,
        packages: [],
      };
    }

    const sharedGradleStack: TJvmStack = {
      framework: await detectSharedGradleFramework(projectPath),
      buildTool: 'Gradle',
    };
    const packages = await Promise.all(
      directories.map(async ({ dir, relPath }) => {
        const pkg = await this.detectWorkspacePackage(
          dir,
          relPath,
          packageManager,
          gradleModules.some((module) => module.relPath === relPath)
            ? sharedGradleStack
            : NO_JVM_STACK,
        );
        const label = choices.find(({ path }) => path === relPath)?.label;

        return { ...pkg, name: label ?? pkg.name };
      }),
    );
    const rootLanguage = pickMainLanguage(
      await countLanguageFiles(
        projectPath,
        new Set([...packages.map((pkg) => pkg.path), ...hiddenPaths]),
      ),
      files,
      dependencies,
    );

    return {
      packageManager: hasWorkspaces
        ? packageManager
        : joinUnique([
            packageManager,
            ...packages.map((pkg) => pkg.packageManager),
          ]),
      framework: joinUnique([
        framework,
        ...packages.map((pkg) => pkg.framework),
      ]),
      language: joinUnique([
        rootLanguage,
        ...packages.map((pkg) => pkg.language),
      ]),
      buildTool: joinUnique([
        buildTool,
        ...packages.map((pkg) => pkg.buildTool),
      ]),
      isMonorepo: hasWorkspaces,
      packages,
    };
  }

  private async detectWorkspacePackage(
    dir: string,
    relPath: string,
    rootPackageManager: string | null,
    inherited: TJvmStack,
  ): Promise<TDetectedPackage> {
    const files = new Set(await readdir(dir).catch((): string[] => []));
    // One broken app must not stop the whole folder from being added.
    const packageJson = await readPackageJson(dir).catch(() => null);
    const dependencies = {
      ...packageJson?.dependencies,
      ...packageJson?.devDependencies,
    };
    const jvm = await detectJvmStack(dir);
    const framework =
      detectFramework(dependencies) ?? jvm.framework ?? inherited.framework;

    return {
      path: relPath,
      name: packageJson?.name ?? null,
      language: pickMainLanguage(
        await countLanguageFiles(dir),
        files,
        dependencies,
      ),
      framework,
      buildTool:
        detectBuildTool(dependencies, framework) ??
        jvm.buildTool ??
        inherited.buildTool,
      packageManager:
        detectPackageManager(packageJson, files) ??
        (packageJson ? rootPackageManager : null),
    };
  }

  private async readPackageJson(dir: string): Promise<TPackageJson | null> {
    try {
      return await readPackageJson(dir);
    } catch {
      throw new BadRequestException(
        `Invalid or unreadable package.json in ${dir}`,
      );
    }
  }
}

async function applyChoices(
  projectPath: string,
  detected: TWorkspacePackageDirectory[],
  choices: TProjectAppChoice[],
): Promise<TWorkspacePackageDirectory[]> {
  const added = await Promise.all(
    choices
      .filter(
        ({ path, isAdded }) =>
          isAdded && !detected.some(({ relPath }) => relPath === path),
      )
      .map(async ({ path }) => {
        // The folder may be gone for now, such as on another Git branch.
        const folder = await resolveRepositoryDirectory(
          projectPath,
          path,
        ).catch(() => null);

        return folder && { dir: folder.absolute, relPath: path };
      }),
  );

  return [...detected, ...added.filter((folder) => folder !== null)].filter(
    ({ relPath }) =>
      !choices.some(({ path, isHidden }) => isHidden && path === relPath),
  );
}

function joinUnique(values: Array<string | null>): string | null {
  const unique = [...new Set(values.filter(Boolean))];

  return unique.length > 0 ? unique.join(', ') : null;
}
