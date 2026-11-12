import { Injectable } from '@nestjs/common';
import {
  BUILD_TOOLS,
  BUNDLER_OWNED_FRAMEWORKS,
} from '../constants/project-metadata.constants.js';

@Injectable()
export class BuildToolDetector {
  detect(
    dependencies: Record<string, string> = {},
    framework: string | null,
  ): string | null {
    const buildTool = BUILD_TOOLS.find(
      ([dependency]) => dependencies[dependency],
    )?.[1];

    if (buildTool) return buildTool;

    if (
      dependencies.typescript &&
      (!framework || !BUNDLER_OWNED_FRAMEWORKS.has(framework))
    ) {
      return 'tsc';
    }

    return null;
  }
}
