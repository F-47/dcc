import { Injectable } from '@nestjs/common';
import type { TPackageJson } from '../types/project-metadata.types.js';

@Injectable()
export class MonorepoDetector {
  detect(files: Set<string>, packageJson: TPackageJson | null): boolean {
    return Boolean(
      packageJson?.workspaces ||
      files.has('pnpm-workspace.yaml') ||
      files.has('lerna.json') ||
      files.has('nx.json') ||
      files.has('turbo.json') ||
      files.has('rush.json'),
    );
  }
}
