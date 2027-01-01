import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { leadsToNetwork } from '../../common/network-links.js';
import { resolveRepositoryDirectory } from '../../common/repository-file.js';
import type { TWorkspacePackageDirectory } from './folder-scan.js';

export type TJvmStack = {
  framework: string | null;
  buildTool: string | null;
};

export const NO_JVM_STACK: TJvmStack = { framework: null, buildTool: null };

const GRADLE_BUILD_FILES = ['build.gradle', 'build.gradle.kts'];
const GRADLE_SETTINGS_FILES = ['settings.gradle', 'settings.gradle.kts'];

const JVM_FRAMEWORKS: ReadonlyArray<readonly [RegExp, string]> = [
  [/springframework\.boot|spring[.-]?boot/i, 'Spring Boot'],
  [/io\.quarkus|libs\.(plugins\.)?quarkus/, 'Quarkus'],
  [/io\.micronaut|libs\.(plugins\.)?micronaut/, 'Micronaut'],
];

export async function detectJvmStack(dir: string): Promise<TJvmStack> {
  const gradle = await readFirst(dir, GRADLE_BUILD_FILES);
  if (gradle !== null) {
    return { framework: findFramework(gradle), buildTool: 'Gradle' };
  }

  const pom = await readFirst(dir, ['pom.xml']);
  if (pom !== null) {
    return { framework: findFramework(pom), buildTool: 'Maven' };
  }

  return NO_JVM_STACK;
}

// What the root build file sets up for every module, so a module's own file may not mention it.
export async function detectSharedGradleFramework(
  rootDir: string,
): Promise<string | null> {
  const gradle = await readFirst(rootDir, GRADLE_BUILD_FILES);
  const sharedStart = gradle?.search(/\b(subprojects|allprojects)\b/) ?? -1;

  return gradle && sharedStart !== -1
    ? findFramework(gradle.slice(sharedStart))
    : null;
}

export async function findGradleModules(
  rootDir: string,
): Promise<TWorkspacePackageDirectory[]> {
  const settings = await readFirst(rootDir, GRADLE_SETTINGS_FILES);
  if (settings === null) return [];

  const folders = await Promise.all(
    parseGradleModules(settings).map((path) =>
      resolveRepositoryDirectory(rootDir, path).catch(() => null),
    ),
  );

  return folders
    .filter((folder) => folder !== null)
    .map(({ absolute, relative }) => ({ dir: absolute, relPath: relative }))
    .filter(({ relPath }) => relPath !== '');
}

function parseGradleModules(settings: string): string[] {
  const code = withoutComments(settings);
  const movedFolders = new Map(
    [
      ...code.matchAll(
        /project\s*\(\s*['"]:?([^'"]+)['"]\s*\)\.projectDir\s*=[^'"\n]*['"]([^'"]+)['"]/g,
      ),
    ].map(([, name, folder]) => [name, folder]),
  );
  const names = [
    ...code.matchAll(/\binclude\b\s*\(?((?:\s*['"][^'"]+['"]\s*,?)+)/g),
  ].flatMap(([, list]) =>
    [...list.matchAll(/['"]:?([^'"]+)['"]/g)].map(([, name]) => name),
  );

  return [...new Set(names)].map(
    (name) => movedFolders.get(name) ?? name.replaceAll(':', '/'),
  );
}

function findFramework(buildFile: string): string | null {
  // "apply false" only picks a version, for the modules that turn the plugin on.
  const code = withoutComments(buildFile).replace(
    /^.*(\bapply\s+false\b|\.apply\(false\)).*$/gm,
    '',
  );

  return JVM_FRAMEWORKS.find(([pattern]) => pattern.test(code))?.[1] ?? null;
}

function withoutComments(code: string): string {
  return code
    .replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, ' ')
    .replace(/^\s*\/\/.*$/gm, '');
}

async function readFirst(dir: string, names: string[]): Promise<string | null> {
  for (const name of names) {
    const path = join(dir, name);
    if (await leadsToNetwork(path, dir)) continue;

    const content = await readFile(path, 'utf8').catch(() => null);
    if (content !== null) return content;
  }

  return null;
}
