import { Injectable } from '@nestjs/common';
import { TPackageJson } from '../types/project-metadata.types';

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
