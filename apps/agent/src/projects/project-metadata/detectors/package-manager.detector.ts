import { Injectable } from '@nestjs/common';
import { parsePackageManager, type TPackageManager } from '@dcc/shared';
import type { TPackageJson } from '../types/project-metadata.types.js';

@Injectable()
export class PackageManagerDetector {
  detect(
    packageJson: TPackageJson | null,
    files: Set<string>,
  ): TPackageManager | null {
    const declared = parsePackageManager(packageJson?.packageManager);
    if (declared) return declared;

    if (files.has('pnpm-lock.yaml')) return 'pnpm';
    if (files.has('yarn.lock')) return 'yarn';
    if (files.has('package-lock.json')) return 'npm';
    if (files.has('bun.lock') || files.has('bun.lockb')) return 'bun';

    return null;
  }
}
