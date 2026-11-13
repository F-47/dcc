import { Injectable } from '@nestjs/common';
import type { TPackageJson } from '../types/project-metadata.types.js';
import { TPackageManager } from '@dcc/shared';

@Injectable()
export class PackageManagerDetector {
  detect(
    packageJson: TPackageJson | null,
    files: Set<string>,
  ): TPackageManager | null {
    if (packageJson?.packageManager) {
      const manager = packageJson.packageManager.split('@')[0];

      if (
        manager === 'npm' ||
        manager === 'pnpm' ||
        manager === 'yarn' ||
        manager === 'bun'
      ) {
        return manager;
      }
    }

    if (files.has('pnpm-lock.yaml')) return 'pnpm';
    if (files.has('yarn.lock')) return 'yarn';
    if (files.has('package-lock.json')) return 'npm';
    if (files.has('bun.lock') || files.has('bun.lockb')) return 'bun';

    return null;
  }
}
