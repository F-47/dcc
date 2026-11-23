import { BadRequestException, Injectable } from '@nestjs/common';
import { readdir, stat } from 'node:fs/promises';
import { Prisma } from '../../../generated/prisma/client.js';
import { readPackageJson } from '../utils/package-json.utils.js';
import { isLocalAbsolutePath } from '../utils/project-path.utils.js';
import { BuildToolDetector } from './detectors/build-tool.detector.js';
import { FrameworkDetector } from './detectors/framework.detector.js';
import { LanguageDetector } from './detectors/language.detector.js';
import { MonorepoDetector } from './detectors/monorepo.detector.js';
import { PackageManagerDetector } from './detectors/package-manager.detector.js';
import { WorkspaceScanner } from './scanners/workspace.scanner.js';
import type {
  TDetectedPackage,
  TPackageJson,
  TProjectStack,
} from './types/project-metadata.types.js';

@Injectable()
export class ProjectMetadataService {
  constructor(
    private readonly packageManagerDetector: PackageManagerDetector,
    private readonly frameworkDetector: FrameworkDetector,
    private readonly buildToolDetector: BuildToolDetector,
    private readonly monorepoDetector: MonorepoDetector,
    private readonly languageDetector: LanguageDetector,
    private readonly workspaceScanner: WorkspaceScanner,
  ) {}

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

  async detect(projectPath: string): Promise<TProjectStack> {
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

    const isMonorepo = this.monorepoDetector.detect(files, packageJson);
    const rootPackageManager = this.packageManagerDetector.detect(
      packageJson,
      files,
    );
    const rootFramework = this.frameworkDetector.detect(dependencies);

    if (!isMonorepo) {
      return {
        packageManager: rootPackageManager,
        framework: rootFramework,
        language: await this.languageDetector.detect(
          projectPath,
          files,
          dependencies,
        ),
        buildTool: this.buildToolDetector.detect(dependencies, rootFramework),
        isMonorepo: false,
        packages: [],
      };
    }

    const packages = await this.scanWorkspacePackages(
      projectPath,
      rootPackageManager,
    );

    return {
      packageManager: rootPackageManager,
      framework: this.aggregate(
        [rootFramework],
        packages.map((pkg) => pkg.framework),
      ),
      language: this.aggregate(
        [
          await this.languageDetector.detect(projectPath, files, dependencies, {
            skipDirPaths: new Set(packages.map((pkg) => pkg.path)),
          }),
        ],
        packages.map((pkg) => pkg.language),
      ),
      buildTool: this.aggregate(
        [this.buildToolDetector.detect(dependencies, rootFramework)],
        packages.map((pkg) => pkg.buildTool),
      ),
      isMonorepo: true,
      packages,
    };
  }

  private async scanWorkspacePackages(
    projectPath: string,
    rootPackageManager: string | null,
  ): Promise<TDetectedPackage[]> {
    const directories = await this.workspaceScanner.scan(projectPath);

    return Promise.all(
      directories.map(({ dir, relPath }) =>
        this.detectWorkspacePackage(dir, relPath, rootPackageManager),
      ),
    );
  }

  private async detectWorkspacePackage(
    dir: string,
    relPath: string,
    rootPackageManager: string | null,
  ): Promise<TDetectedPackage> {
    const entries = await readdir(dir).catch((): string[] => []);

    const files = new Set(entries);
    const packageJson = await this.readPackageJson(dir);

    const dependencies = {
      ...packageJson?.dependencies,
      ...packageJson?.devDependencies,
    };

    const framework = this.frameworkDetector.detect(dependencies);

    return {
      path: relPath,
      name: packageJson?.name ?? null,
      language: await this.languageDetector.detect(dir, files, dependencies),
      framework,
      buildTool: this.buildToolDetector.detect(dependencies, framework),
      packageManager:
        this.packageManagerDetector.detect(packageJson, files) ??
        rootPackageManager,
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

  private aggregate(
    rootValues: Array<string | null>,
    packageValues: Array<string | null>,
  ): string | null {
    const unique = [
      ...new Set(rootValues.concat(packageValues).filter(Boolean)),
    ];

    return unique.length > 0 ? unique.join(', ') : null;
  }
}
