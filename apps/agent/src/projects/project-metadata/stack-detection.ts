import { parsePackageManager, type TPackageManager } from '@deveye/shared';
import type { TPackageJson } from '../../common/package-json.js';
import {
  BUILD_TOOLS,
  BUNDLER_OWNED_FRAMEWORKS,
  FRAMEWORKS,
  LANGUAGE_PRIORITY,
} from './project-metadata.constants.js';

type TDependencies = Record<string, string>;

const MONOREPO_FILES = [
  'pnpm-workspace.yaml',
  'lerna.json',
  'nx.json',
  'turbo.json',
  'rush.json',
];

export function detectPackageManager(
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

export function isMonorepo(
  files: Set<string>,
  packageJson: TPackageJson | null,
): boolean {
  return (
    Boolean(packageJson?.workspaces) ||
    MONOREPO_FILES.some((file) => files.has(file))
  );
}

export function detectFramework(dependencies: TDependencies): string | null {
  return FRAMEWORKS.find(([name]) => dependencies[name])?.[1] ?? null;
}

export function detectBuildTool(
  dependencies: TDependencies,
  framework: string | null,
): string | null {
  const buildTool = BUILD_TOOLS.find(([name]) => dependencies[name])?.[1];

  if (buildTool) return buildTool;

  const frameworkBundles = framework && BUNDLER_OWNED_FRAMEWORKS.has(framework);

  return dependencies.typescript && !frameworkBundles ? 'tsc' : null;
}

export function pickMainLanguage(
  fileCounts: Map<string, number>,
  files: Set<string>,
  dependencies: TDependencies,
): string | null {
  if (fileCounts.size === 0) return languageFromMarkers(files, dependencies);

  let mainLanguage: string | null = null;
  let mainCount = 0;

  for (const language of LANGUAGE_PRIORITY) {
    const count = fileCounts.get(language) ?? 0;

    if (count > mainCount) {
      mainLanguage = language;
      mainCount = count;
    }
  }

  return mainLanguage;
}

function languageFromMarkers(
  files: Set<string>,
  dependencies: TDependencies,
): string | null {
  if (files.has('tsconfig.json') || dependencies.typescript) {
    return 'TypeScript';
  }
  if (files.has('jsconfig.json')) return 'JavaScript';
  if (
    ['pyproject.toml', 'requirements.txt', 'Pipfile'].some((file) =>
      files.has(file),
    )
  ) {
    return 'Python';
  }
  if (files.has('go.mod')) return 'Go';
  if (files.has('Cargo.toml')) return 'Rust';
  if (files.has('pom.xml') || files.has('build.gradle')) return 'Java';

  return null;
}
