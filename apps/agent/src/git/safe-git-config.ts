import { errorCodeOf } from '../common/file-checks.js';
import { runTool } from '../common/run-tool.js';

type TSetting = [key: string, value: string];

// Git runs the programs these settings name, and a downloaded folder can bring its own .git/config.
const SAFE_SETTINGS: TSetting[] = [
  ['core.fsmonitor', 'false'],
  ['core.hooksPath', '/dev/null'],
  ['log.showSignature', 'false'],
];
const COMMANDS_WITH_FILTERS = ['status', 'diff'];
const KNOWN_FILTER =
  /^(git-lfs (clean -- %f|filter-process)|"?git-crypt"? clean( --key-name=[\w-]+)?)$/;

export async function safeGitEnv(
  git: string,
  [command]: string[],
  cwd: string,
): Promise<NodeJS.ProcessEnv> {
  const filters = COMMANDS_WITH_FILTERS.includes(command)
    ? findUnsafeFilters(await readFilterSettings(git, cwd))
    : [];

  return {
    ...toEnv([...SAFE_SETTINGS, ...filters.flatMap(turnOff)]),
    // Git downloads missing files by itself, with a program the project can choose.
    GIT_ALLOW_PROTOCOL: 'none',
  };
}

function findUnsafeFilters(output: string): string[] {
  const settings = parseSettings(output);
  const hasLfsExtension = settings.some(
    ({ key, isFromProject }) =>
      isFromProject && key.startsWith('lfs.extension.'),
  );

  return settings.flatMap(({ key, value, isFromProject }) => {
    const name = /^filter\.(.*)\.(?:clean|process)$/.exec(key)?.[1];
    const isUnsafe =
      (isFromProject && !KNOWN_FILTER.test(value)) ||
      (hasLfsExtension && value.includes('git-lfs'));

    return name !== undefined && isUnsafe ? [name] : [];
  });
}

function parseSettings(output: string) {
  return [...output.matchAll(/([^\0]*)\0([^\0\n]*)\n?([^\0]*)\0/g)].map(
    ([, scope, key, value]) => ({
      key,
      value,
      isFromProject: scope === 'local' || scope === 'worktree',
    }),
  );
}

function turnOff(filter: string): TSetting[] {
  return [
    [`filter.${filter}.clean`, ''],
    [`filter.${filter}.process`, ''],
    [`filter.${filter}.required`, 'false'],
  ];
}

// Not "-c key=value", which a filter name with "=" in it could break out of.
function toEnv(settings: TSetting[]): NodeJS.ProcessEnv {
  return Object.fromEntries([
    ['GIT_CONFIG_COUNT', String(settings.length)],
    ...settings.flatMap(([key, value], index) => [
      [`GIT_CONFIG_KEY_${index}`, key],
      [`GIT_CONFIG_VALUE_${index}`, value],
    ]),
  ]) as NodeJS.ProcessEnv;
}

async function readFilterSettings(git: string, cwd: string): Promise<string> {
  try {
    return await runTool(
      git,
      [
        'config',
        '-z',
        '--show-scope',
        '--get-regexp',
        '^(filter\\..*\\.(clean|process)|lfs\\.extension\\..*\\.clean)$',
      ],
      { cwd },
    );
  } catch (error) {
    // Git's way to say that no filter is configured.
    if (errorCodeOf(error) === 1) return '';

    throw error;
  }
}
