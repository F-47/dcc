import { BadRequestException } from '@nestjs/common';
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ProjectMetadataService } from './project-metadata.service.js';

type TFixture = Record<string, string>;

const tempDirs: string[] = [];

/**
 * Materializes a fixture tree: keys are `/`-separated relative paths,
 * values are file contents.
 */
async function createFixture(files: TFixture): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'project-metadata-'));
  tempDirs.push(root);

  for (const [relPath, content] of Object.entries(files)) {
    const filePath = join(root, ...relPath.split('/'));
    await mkdir(join(filePath, '..'), { recursive: true });
    await writeFile(filePath, content, 'utf8');
  }

  return root;
}

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

const pkg = (json: Record<string, unknown>) => JSON.stringify(json);

describe('ProjectMetadataService', () => {
  const service = new ProjectMetadataService();

  describe('detect - single package', () => {
    it('detects a TypeScript React project by source files', async () => {
      const root = await createFixture({
        'package.json': pkg({
          dependencies: { react: '^18.0.0', 'react-dom': '^18.0.0' },
          devDependencies: { typescript: '^5.0.0', vite: '^5.0.0' },
        }),
        'tsconfig.json': '{}',
        'src/App.tsx': 'export const App = () => null;',
        'src/main.ts': 'import { App } from "./App";',
        'src/utils.ts': 'export const noop = () => {};',
        'README.md': '# demo',
      });

      const stack = await service.detect(root);

      expect(stack.language).toBe('TypeScript');
      expect(stack.framework).toBe('React');
      expect(stack.buildTool).toBe('Vite');
      expect(stack.isMonorepo).toBe(false);
      expect(stack.packages).toEqual([]);
    });

    it('reports JavaScript when JS sources dominate even with tsconfig present', async () => {
      const root = await createFixture({
        'package.json': pkg({ dependencies: { lodash: '^4.0.0' } }),
        'tsconfig.json': '{}',
        'src/a.js': 'module.exports = {};',
        'src/b.js': 'module.exports = {};',
        'src/c.js': 'module.exports = {};',
        'src/types.ts': 'export type A = string;',
      });

      const stack = await service.detect(root);

      // The language reflects the actual source files, not the marker file.
      expect(stack.language).toBe('JavaScript');
    });

    it('falls back to marker files when no source files exist', async () => {
      const root = await createFixture({
        'package.json': pkg({}),
        'tsconfig.json': '{}',
      });

      const stack = await service.detect(root);

      expect(stack.language).toBe('TypeScript');
    });

    it('detects a Python project without package.json', async () => {
      const root = await createFixture({
        'requirements.txt': 'flask==3.0.0',
        'app.py': 'print("hi")',
      });

      const stack = await service.detect(root);

      expect(stack.language).toBe('Python');
      expect(stack.framework).toBeNull();
      expect(stack.isMonorepo).toBe(false);
    });

    it('ignores node_modules and dist when counting languages', async () => {
      const root = await createFixture({
        'package.json': pkg({
          devDependencies: { typescript: '^5.0.0' },
        }),
        'tsconfig.json': '{}',
        'src/index.ts': 'export {};',
        'node_modules/dep/index.py': 'print("dep")',
        'node_modules/dep/index.go': 'package dep',
        'dist/bundle.js': 'var a=1;',
      });

      const stack = await service.detect(root);

      expect(stack.language).toBe('TypeScript');
    });

    it('detects package manager from lockfile', async () => {
      const root = await createFixture({
        'package.json': pkg({}),
        'pnpm-lock.yaml': 'lockfileVersion: 9',
      });

      const stack = await service.detect(root);

      expect(stack.packageManager).toBe('pnpm');
    });

    it('prefers the packageManager field over lockfiles', async () => {
      const root = await createFixture({
        'package.json': pkg({ packageManager: 'yarn@4.1.0' }),
        'package-lock.json': '{}',
      });

      const stack = await service.detect(root);

      expect(stack.packageManager).toBe('yarn');
    });

    it('does not report tsc as build tool for Next.js', async () => {
      const root = await createFixture({
        'package.json': pkg({
          dependencies: { next: '^15.0.0', react: '^18.0.0' },
          devDependencies: { typescript: '^5.0.0' },
        }),
        'tsconfig.json': '{}',
        'app/page.tsx': 'export default function Page() {}',
      });

      const stack = await service.detect(root);

      expect(stack.framework).toBe('Next.js');
      expect(stack.buildTool).toBeNull();
    });

    it('reports tsc as build tool for a plain TypeScript lib', async () => {
      const root = await createFixture({
        'package.json': pkg({
          devDependencies: { typescript: '^5.0.0' },
        }),
        'tsconfig.json': '{}',
        'src/index.ts': 'export {};',
      });

      const stack = await service.detect(root);

      expect(stack.buildTool).toBe('tsc');
    });

    it('throws for a path that does not exist', async () => {
      await expect(
        service.detect(join(tmpdir(), 'no-such-dir-xyz')),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws when the path is a file, not a directory', async () => {
      const root = await createFixture({ 'file.txt': 'x' });

      await expect(service.detect(join(root, 'file.txt'))).rejects.toThrow(
        BadRequestException,
      );
    });
  });

  describe('detect - monorepo', () => {
    it('detects per-package frameworks and languages', async () => {
      const root = await createFixture({
        'package.json': pkg({
          name: 'root',
          workspaces: ['apps/*', 'packages/*'],
          devDependencies: { typescript: '^5.0.0' },
        }),
        'pnpm-workspace.yaml': 'packages:\n  - apps/*\n',
        'turbo.json': '{}',
        'tsconfig.json': '{}',
        'apps/web/package.json': pkg({
          name: '@demo/web',
          dependencies: { next: '^15.0.0', react: '^18.0.0' },
        }),
        'apps/web/app/page.tsx': 'export default function Page() {}',
        'apps/api/package.json': pkg({
          name: '@demo/api',
          dependencies: { '@nestjs/core': '^10.0.0' },
        }),
        'apps/api/src/main.js': 'console.log("api");',
        'packages/ui/package.json': pkg({
          name: '@demo/ui',
          devDependencies: { typescript: '^5.0.0' },
        }),
        'packages/ui/src/button.ts': 'export const Button = () => {};',
        'scripts/legacy.py': 'print("root script")',
      });

      const stack = await service.detect(root);

      expect(stack.isMonorepo).toBe(true);

      const byPath = new Map(stack.packages.map((p) => [p.path, p]));
      expect([...byPath.keys()].sort()).toEqual([
        'apps/api',
        'apps/web',
        'packages/ui',
      ]);

      expect(byPath.get('apps/web')).toMatchObject({
        name: '@demo/web',
        framework: 'Next.js',
        language: 'TypeScript',
      });

      expect(byPath.get('apps/api')).toMatchObject({
        name: '@demo/api',
        framework: 'NestJS',
        language: 'JavaScript',
      });

      expect(byPath.get('packages/ui')).toMatchObject({
        name: '@demo/ui',
        framework: null,
        language: 'TypeScript',
      });

      // Root aggregates every unique value found across the workspace.
      const frameworks = (stack.framework ?? '').split(', ').sort();
      expect(frameworks).toEqual(['NestJS', 'Next.js']);
      expect(stack.language).toContain('TypeScript');
      expect(stack.language).toContain('JavaScript');
      expect(stack.language).toContain('Python');
    });

    it('inherits the root package manager into sub-packages', async () => {
      const root = await createFixture({
        'package.json': pkg({
          name: 'root',
          workspaces: ['apps/*'],
        }),
        'pnpm-lock.yaml': 'lockfileVersion: 9',
        'apps/web/package.json': pkg({
          name: 'web',
          dependencies: { react: '^18.0.0' },
        }),
        'apps/web/src/index.jsx': 'export {};',
      });

      const stack = await service.detect(root);

      expect(stack.packageManager).toBe('pnpm');
      expect(stack.packages[0]?.packageManager).toBe('pnpm');
    });

    it('does not double-count package files in the root language scan', async () => {
      const root = await createFixture({
        'package.json': pkg({
          name: 'root',
          workspaces: ['apps/*'],
        }),
        // Only one JS file lives outside packages; everything else is TS.
        'tools/gen.js': 'module.exports = {};',
        'apps/web/package.json': pkg({ name: 'web' }),
        'apps/web/src/a.ts': 'export {};',
        'apps/web/src/b.ts': 'export {};',
        'apps/web/src/c.ts': 'export {};',
      });

      const stack = await service.detect(root);

      // Root scan sees only the 1 JS file (packages are excluded, so no
      // double-counting); packages contribute 3 TS. Both values surface.
      expect(stack.language).toBe('JavaScript, TypeScript');
    });

    it('stops scanning at the depth limit', async () => {
      const root = await createFixture({
        'package.json': pkg({ name: 'root', turbo: 'x' }),
        'turbo.json': '{}',
        'a/b/c/d/e/package.json': pkg({ name: 'too-deep' }),
        'a/b/package.json': pkg({ name: 'within-depth' }),
      });

      const stack = await service.detect(root);

      expect(stack.packages.map((p) => p.path)).toEqual(['a/b']);
    });

    it('skips copies of the project in dot folders', async () => {
      const root = await createFixture({
        'package.json': pkg({ workspaces: ['packages/*'] }),
        'packages/core/package.json': pkg({ name: 'core' }),
        'packages/core/index.ts': 'export {};',
        '.claude/worktrees/agent-1/package.json': pkg({ name: 'copy' }),
        '.claude/worktrees/agent-1/a.js': 'module.exports = {};',
        '.claude/worktrees/agent-1/packages/core/package.json': pkg({
          name: 'core',
        }),
      });

      const stack = await service.detect(root);

      expect(stack.packages.map(({ path }) => path)).toEqual(['packages/core']);
      expect(stack.language).toBe('TypeScript');
    });

    it('skips node_modules while looking for workspace packages', async () => {
      const root = await createFixture({
        'package.json': pkg({ name: 'root', workspaces: ['packages/*'] }),
        'packages/real/package.json': pkg({ name: 'real' }),
        'packages/real/src/index.ts': 'export {};',
        'node_modules/fake/package.json': pkg({ name: 'fake' }),
        'node_modules/fake/index.js': 'module.exports = {};',
      });

      const stack = await service.detect(root);

      expect(stack.packages.map((p) => p.path)).toEqual(['packages/real']);
      expect(stack.packages[0]?.name).toBe('real');
    });
  });

  describe('detect - app choices', () => {
    const choice = { label: null, isAdded: false, isHidden: false };
    const files = {
      'build.gradle': '',
      'common/build.gradle': '',
      'common/A.java': '',
      'frontend/package.json': pkg({ name: 'web' }),
      'frontend/a.ts': '',
      'users/build.gradle': '',
      'users/A.java': '',
      'plain/main.py': '',
    };

    it('adds, hides and renames apps', async () => {
      const root = await createFixture(files);

      const stack = await service.detect(root, [
        { ...choice, path: 'common', isHidden: true },
        { ...choice, path: 'plain', isAdded: true },
        { ...choice, path: 'users', label: 'Users API' },
      ]);

      expect(
        stack.packages.map(({ path, name }) => [path, name]).sort(),
      ).toEqual([
        ['frontend', 'web'],
        ['plain', null],
        ['users', 'Users API'],
      ]);
    });

    it('leaves out an added folder that is gone or outside the project', async () => {
      const root = await createFixture(files);

      const stack = await service.detect(root, [
        { ...choice, path: 'gone', isAdded: true },
        { ...choice, path: '..', isAdded: true },
      ]);

      expect(stack.packages.map(({ path }) => path).sort()).toEqual([
        'common',
        'frontend',
        'users',
      ]);
    });

    it('reads Java services from their build files and settings.gradle', async () => {
      const root = await createFixture({
        'build.gradle':
          "plugins { id 'org.springframework.boot' version '4.0.0' apply false }",
        'settings.gradle': `
          include 'common-modules',
            'users-service'
          include(":services:tickets")
          // include 'old'
          include 'moved', 'missing', 'outside'
          project(':moved').projectDir = file('apps/moved')
          project(':outside').projectDir = new File(settingsDir, '../')
        `,
        'common-modules/build.gradle': "plugins { id 'java-library' }",
        'users-service/build.gradle':
          'plugins { alias(libs.plugins.spring.boot) }',
        'services/tickets/src/A.java': '',
        'apps/moved/src/A.java': '',
        'old/A.java': '',
        'legacy/pom.xml':
          '<parent><artifactId>spring-boot-starter-parent</artifactId></parent>',
      });

      const stack = await service.detect(root);

      expect(
        stack.packages
          .map(({ path, framework, buildTool }) => [path, framework, buildTool])
          .sort(),
      ).toEqual([
        ['apps/moved', null, 'Gradle'],
        ['common-modules', null, 'Gradle'],
        ['legacy', 'Spring Boot', 'Maven'],
        ['services/tickets', null, 'Gradle'],
        ['users-service', 'Spring Boot', 'Gradle'],
      ]);
    });

    it('uses what the root build.gradle sets up for its modules', async () => {
      const root = await createFixture({
        'build.gradle':
          "subprojects { apply plugin: 'org.springframework.boot' }",
        'settings.gradle': "include 'users', 'tickets'",
        'users/src/A.java': '',
        'tickets/src/A.java': '',
        'frontend/package.json': pkg({ dependencies: { react: '^19.0.0' } }),
      });

      const stack = await service.detect(root);

      expect(
        stack.packages.map(({ path, framework }) => [path, framework]).sort(),
      ).toEqual([
        ['frontend', 'React'],
        ['tickets', 'Spring Boot'],
        ['users', 'Spring Boot'],
      ]);
    });

    it('keeps a Gradle project with one module as a single project', async () => {
      const root = await createFixture({
        'build.gradle': '',
        'settings.gradle': "include ':app'",
        'app/build.gradle': '',
      });

      const stack = await service.detect(root);

      expect(stack).toMatchObject({ buildTool: 'Gradle', packages: [] });
    });

    it('finds C# projects', async () => {
      const root = await createFixture({
        'api/Api.csproj': '',
        'api/Program.cs': '',
      });

      const stack = await service.detect(root);

      expect(stack.packages).toMatchObject([{ path: 'api', language: 'C#' }]);
    });
  });
});
