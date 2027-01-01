export const FRAMEWORKS: ReadonlyArray<readonly [string, string]> = [
  ['next', 'Next.js'],
  ['nuxt', 'Nuxt'],
  ['@sveltejs/kit', 'SvelteKit'],
  ['astro', 'Astro'],
  ['@remix-run/react', 'Remix'],
  ['@nestjs/core', 'NestJS'],
  ['@angular/core', 'Angular'],
  ['vue', 'Vue'],
  ['svelte', 'Svelte'],
  ['react', 'React'],
  ['express', 'Express'],
  ['fastify', 'Fastify'],
  ['koa', 'Koa'],
];

export const BUILD_TOOLS: ReadonlyArray<readonly [string, string]> = [
  ['react-scripts', 'Create React App'],
  ['@angular/cli', 'Angular CLI'],
  ['@vue/cli-service', 'Vue CLI'],
  ['vite', 'Vite'],
  ['webpack', 'Webpack'],
  ['rollup', 'Rollup'],
  ['parcel', 'Parcel'],
  ['esbuild', 'esbuild'],
  ['turbopack', 'Turbopack'],
];

export const BUNDLER_OWNED_FRAMEWORKS = new Set([
  'Next.js',
  'Nuxt',
  'Astro',
  'SvelteKit',
  'Remix',
  'Angular',
]);

export const LANGUAGE_PRIORITY: readonly string[] = [
  'TypeScript',
  'JavaScript',
  'Python',
  'Go',
  'Rust',
  'Java',
  'Ruby',
  'PHP',
  'C#',
  'Kotlin',
  'Swift',
  'Scala',
];

export const LANGUAGE_BY_EXTENSION: Record<string, string> = {
  '.ts': 'TypeScript',
  '.tsx': 'TypeScript',
  '.mts': 'TypeScript',
  '.cts': 'TypeScript',
  '.js': 'JavaScript',
  '.jsx': 'JavaScript',
  '.mjs': 'JavaScript',
  '.cjs': 'JavaScript',
  '.py': 'Python',
  '.go': 'Go',
  '.rs': 'Rust',
  '.java': 'Java',
  '.rb': 'Ruby',
  '.php': 'PHP',
  '.cs': 'C#',
  '.kt': 'Kotlin',
  '.swift': 'Swift',
  '.scala': 'Scala',
};

export const APP_FILES: readonly string[] = [
  'package.json',
  'pyproject.toml',
  'requirements.txt',
  'go.mod',
  'Cargo.toml',
  'pom.xml',
  'build.gradle',
  'build.gradle.kts',
  'composer.json',
  'Gemfile',
];

export const APP_FILE_EXTENSIONS: readonly string[] = ['.csproj'];

export const SAMPLE_DIRS = new Set([
  'example',
  'examples',
  'demo',
  'demos',
  'fixtures',
  '__fixtures__',
  'test',
  'tests',
  '__tests__',
  'templates',
]);
