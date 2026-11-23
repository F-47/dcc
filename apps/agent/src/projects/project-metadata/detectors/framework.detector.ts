import { Injectable } from '@nestjs/common';
import { FRAMEWORKS } from '../project-metadata.constants.js';

@Injectable()
export class FrameworkDetector {
  detect(dependencies: Record<string, string> = {}): string | null {
    return (
      FRAMEWORKS.find(([dependency]) => dependencies[dependency])?.[1] ?? null
    );
  }
}
