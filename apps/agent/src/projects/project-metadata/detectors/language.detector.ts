import { Injectable } from '@nestjs/common';
import { LANGUAGE_PRIORITY } from '../constants/project-metadata.constants.js';
import { LanguageScanner } from '../scanners/language.scanner.js';

@Injectable()
export class LanguageDetector {
  constructor(private readonly languageScanner: LanguageScanner) {}

  async detect(
    dir: string,
    files: Set<string>,
    dependencies: Record<string, string>,
    options: { skipDirPaths?: Set<string> } = {},
  ): Promise<string | null> {
    const counts = await this.languageScanner.scan(dir, options.skipDirPaths);

    if (counts.size > 0) {
      let bestLanguage: string | null = null;
      let bestCount = 0;

      for (const language of LANGUAGE_PRIORITY) {
        const count = counts.get(language) ?? 0;

        if (count > bestCount) {
          bestLanguage = language;
          bestCount = count;
        }
      }

      return bestLanguage;
    }

    return this.languageFromMarkers(files, dependencies);
  }

  private languageFromMarkers(
    files: Set<string>,
    dependencies: Record<string, string>,
  ): string | null {
    if (files.has('tsconfig.json') || dependencies.typescript) {
      return 'TypeScript';
    }

    if (files.has('jsconfig.json')) {
      return 'JavaScript';
    }

    if (
      files.has('pyproject.toml') ||
      files.has('requirements.txt') ||
      files.has('Pipfile')
    ) {
      return 'Python';
    }

    if (files.has('go.mod')) return 'Go';
    if (files.has('Cargo.toml')) return 'Rust';
    if (files.has('pom.xml') || files.has('build.gradle')) return 'Java';

    return null;
  }
}
