import type { TAiToolId, TSummaryUsage } from '@deveye/shared';
import { createHash } from 'node:crypto';
import { glob, mkdir, writeFile } from 'node:fs/promises';
import { delimiter, join } from 'node:path';
import { parse as parseToml } from 'smol-toml';
import { z } from 'zod';
import { DEVEYE_FOLDER } from '../agent-terminals/alerts/hook-files.js';
import {
  isRecord,
  readConfigFile,
  textOf,
} from '../ai-tools/config-files/config-file.js';
import { codexHome } from '../ai-tools/history/codex/skill-uses.js';
import { runAiTool } from '../ai-tools/installed/installed-ai-tools.js';

const CLAUDE_BUDGET_USD = 5;
const SECRET_FILES = ['.env*', '*.pem', '*.key'];

// Claude Code's validator only knows draft-07.
function toJsonSchema(schema: z.ZodType): string {
  return JSON.stringify(z.toJSONSchema(schema, { target: 'draft-7' }));
}

// --ignore-user-config drops the user's sandbox, and without one Codex refuses every command.
async function readWindowsSandbox(): Promise<string> {
  const { data } = await readConfigFile(
    join(codexHome(), 'config.toml'),
    parseToml,
  );
  const windows = data?.windows;
  return (isRecord(windows) && textOf(windows.sandbox)) || 'unelevated';
}

// The unelevated sandbox can't start Store app aliases, like the Store's pwsh.exe,
// so Codex falls back to the built-in Windows PowerShell.
function withoutStoreApps(): NodeJS.ProcessEnv {
  const key =
    Object.keys(process.env).find((name) => name.toUpperCase() === 'PATH') ??
    'PATH';
  const folders = (process.env[key] ?? '').split(delimiter);

  return {
    [key]: folders
      .filter((folder) => !/[\\/]WindowsApps([\\/]|$)/i.test(folder))
      .join(delimiter),
  };
}

const SANDBOX_FAILURE = 'CreateProcessAsUserW failed';

type TSummaryRequest = {
  prompt: string;
  schema: z.ZodType;
  projectPath: string;
  toolPath: string;
  model: string | null;
};

type TSummaryRun = { args: string[]; input?: string; env?: NodeJS.ProcessEnv };

type TSummaryReply = {
  summary?: unknown;
  usage?: TSummaryUsage;
  error?: string;
};

type TSummaryTool = {
  prepare: (request: TSummaryRequest) => TSummaryRun | Promise<TSummaryRun>;
  read: (output: string) => TSummaryReply;
};

const claudeReplySchema = z.object({
  is_error: z.boolean(),
  subtype: z.string().optional(),
  result: z.string().optional(),
  errors: z.array(z.string()).optional(),
  structured_output: z.unknown().optional(),
  // Per model, because Claude Code can use a second, smaller one along the way.
  modelUsage: z
    .record(
      z.string(),
      z.object({
        inputTokens: z.number(),
        outputTokens: z.number(),
        cacheReadInputTokens: z.number(),
        cacheCreationInputTokens: z.number(),
      }),
    )
    .optional()
    .catch(undefined),
  total_cost_usd: z.number().optional().catch(undefined),
});

const codexEventSchema = z.object({
  type: z.string(),
  item: z
    .object({
      type: z.string(),
      text: z.string().optional(),
      aggregated_output: z.string().optional(),
      exit_code: z.number().nullish(),
    })
    .optional(),
  error: z.object({ message: z.string().optional() }).optional(),
  usage: z
    .object({
      input_tokens: z.number(),
      cached_input_tokens: z.number().default(0),
      cache_write_input_tokens: z.number().default(0),
      output_tokens: z.number(),
    })
    .optional()
    .catch(undefined),
});

const antigravityReplySchema = z.object({
  error: z.string().optional(),
  structured_output: z.unknown().optional(),
});

const openCodeEventSchema = z.object({
  type: z.string(),
  part: z
    .object({
      text: z.string().optional(),
      cost: z.number().optional().catch(undefined),
      tokens: z
        .object({
          input: z.number(),
          output: z.number(),
          reasoning: z.number().default(0),
          cache: z.object({ read: z.number(), write: z.number() }),
        })
        .optional()
        .catch(undefined),
    })
    .optional(),
  error: z.object({ message: z.string().optional() }).optional(),
});

export const SUMMARY_TOOLS: Record<TAiToolId, TSummaryTool> = {
  'claude-code': {
    prepare: ({ prompt, schema, model }) => ({
      args: [
        '--print',
        // Restricted mode ignores the project's own settings and hooks, which could run commands.
        '--restricted',
        '--strict-mcp-config',
        '--no-session-persistence',
        `--max-budget-usd=${CLAUDE_BUDGET_USD}`,
        '--tools=Read,Glob',
        `--disallowedTools=${SECRET_FILES.map((file) => `Read(**/${file})`).join()}`,
        '--output-format=json',
        `--json-schema=${toJsonSchema(schema)}`,
        ...(model ? [`--model=${model}`] : []),
      ],
      input: prompt,
    }),
    read: (output) => {
      const reply = claudeReplySchema.parse(JSON.parse(output));
      if (reply.subtype === 'error_max_budget_usd') {
        return {
          error:
            'this summary used more than DevEye allows for one run. Try a smaller model, such as Sonnet.',
        };
      }

      return reply.is_error
        ? { error: reply.result ?? reply.errors?.join(' ') ?? 'unknown reason' }
        : {
            summary: reply.structured_output,
            usage: toUsage(
              Object.values(reply.modelUsage ?? {}).map((model) => ({
                input: model.inputTokens,
                output: model.outputTokens,
                cacheRead: model.cacheReadInputTokens,
                cacheWrite: model.cacheCreationInputTokens,
              })),
              reply.total_cost_usd,
            ),
          };
    },
  },
  codex: {
    prepare: async ({ prompt, schema, model }) => ({
      args: [
        'exec',
        '--sandbox=read-only',
        '--config=approval_policy=never',
        ...(process.platform === 'win32'
          ? [`--config=windows.sandbox=${await readWindowsSandbox()}`]
          : []),
        '--ephemeral',
        '--ignore-user-config',
        '--ignore-rules',
        '--skip-git-repo-check',
        '--json',
        `--output-schema=${await writeSchemaFile(schema)}`,
        ...(model ? [`--model=${model}`] : []),
        '-',
      ],
      input: `${prompt}\n\nOnly read files inside this folder, and never open ${SECRET_FILES.join(', ')} files.`,
      ...(process.platform === 'win32' ? { env: withoutStoreApps() } : {}),
    }),
    read: (output) => {
      const events = readEvents(output, codexEventSchema);
      const failure = events.find(({ type }) => type === 'turn.failed');
      if (failure) return { error: failure.error?.message ?? 'unknown reason' };

      const commands = events.flatMap(({ type, item }) =>
        type === 'item.completed' && item?.type === 'command_execution'
          ? item
          : [],
      );
      const sandboxBlocked =
        commands.some(({ aggregated_output }) =>
          aggregated_output?.includes(SANDBOX_FAILURE),
        ) && !commands.some(({ exit_code }) => exit_code === 0);
      if (sandboxBlocked) {
        return {
          error:
            "it couldn't run commands in its Windows sandbox, so it couldn't read the project",
        };
      }

      const answer = events.findLast(
        ({ item }) => item?.type === 'agent_message',
      );

      return {
        summary: JSON.parse(answer?.item?.text ?? ''),
        usage: toUsage(
          events.flatMap(({ usage }) =>
            usage
              ? {
                  // Codex counts the cached tokens as input too.
                  input:
                    usage.input_tokens -
                    usage.cached_input_tokens -
                    usage.cache_write_input_tokens,
                  output: usage.output_tokens,
                  cacheRead: usage.cached_input_tokens,
                  cacheWrite: usage.cache_write_input_tokens,
                }
              : [],
          ),
        ),
      };
    },
  },
  opencode: {
    prepare: async ({ prompt, schema, model, toolPath }) => ({
      args: [
        'run',
        '--standalone',
        '--format=json',
        ...((await canArchive(toolPath)) ? ['--archived'] : []),
        ...(model ? [`--model=${model}`] : []),
      ],
      input: `${prompt}\n\nReply with only a JSON object that matches this JSON Schema, without a code block:\n${toJsonSchema(schema)}`,
      env: {
        // The project's own plugins would run on this computer.
        OPENCODE_DISABLE_PROJECT_CONFIG: '1',
        OPENCODE_CONFIG_CONTENT: JSON.stringify({
          permissions: [
            { action: '*', resource: '*', effect: 'deny' },
            { action: 'read', resource: '*', effect: 'allow' },
            { action: 'glob', resource: '*', effect: 'allow' },
            ...SECRET_FILES.map((file) => ({
              action: 'read',
              resource: `*${file}`,
              effect: 'deny',
            })),
          ],
        }),
      },
    }),
    read: (output) => {
      const events = readEvents(output, openCodeEventSchema);
      const failure = events.find(({ type }) => type === 'error');
      if (failure) return { error: failure.error?.message ?? 'unknown reason' };

      const text = events.findLast(({ part }) => part?.text)?.part?.text ?? '';

      return {
        summary: JSON.parse(
          text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1),
        ),
        usage: toUsage(
          events.flatMap(({ part }) =>
            part?.tokens
              ? {
                  input: part.tokens.input,
                  output: part.tokens.output + part.tokens.reasoning,
                  cacheRead: part.tokens.cache.read,
                  cacheWrite: part.tokens.cache.write,
                }
              : [],
          ),
          events.reduce((total, { part }) => total + (part?.cost ?? 0), 0),
        ),
      };
    },
  },
  antigravity: {
    prepare: async ({ prompt, schema, projectPath, model }) => ({
      args: [
        '--mode=plan',
        '--sandbox',
        `--settings=${JSON.stringify({
          permissions: {
            allow: [`read_file(${projectPath})`],
            deny: [
              ...(await findSecretFiles(projectPath)).map(
                (file) => `read_file(${file})`,
              ),
              'command(*)',
              'write_file(*)',
            ],
          },
        })}`,
        '--output-format=json',
        `--json-schema=${await writeSchemaFile(schema)}`,
        ...(model ? [`--model=${model}`] : []),
        '--print',
        `${prompt}\n\nUse only your file reading and file search tools, never commands, and only inside this folder.`,
      ],
    }),
    read: (output) => {
      const reply = antigravityReplySchema.parse(
        JSON.parse(output.slice(output.indexOf('{'))),
      );

      return reply.structured_output
        ? { summary: reply.structured_output }
        : { error: reply.error ?? 'it returned no summary' };
    },
  },
};

function readEvents<T>(output: string, schema: z.ZodType<T>): T[] {
  return output
    .split('\n')
    .filter((line) => line.startsWith('{'))
    .map((line) => schema.parse(JSON.parse(line)));
}

// Adds up the steps of one run. A cost of 0 means the tool doesn't know it, not that it was free.
function toUsage(
  steps: TSummaryUsage['tokens'][],
  costUsd = 0,
): TSummaryUsage | undefined {
  if (steps.length === 0) return undefined;

  const sum = (key: keyof TSummaryUsage['tokens']) =>
    steps.reduce((total, step) => total + step[key], 0);

  return {
    tokens: {
      input: sum('input'),
      output: sum('output'),
      cacheRead: sum('cacheRead'),
      cacheWrite: sum('cacheWrite'),
    },
    costUsd: costUsd || null,
  };
}

// Some OpenCode versions stop at this flag, and without it the summary shows up in the user's session list.
async function canArchive(toolPath: string): Promise<boolean> {
  const help = await runAiTool(toolPath, ['run', '--help'], 10_000).catch(
    () => '',
  );

  return help.includes('--archived');
}

// Antigravity only blocks exact paths, not patterns.
async function findSecretFiles(projectPath: string): Promise<string[]> {
  const files = glob(
    SECRET_FILES.map((file) => `**/${file}`),
    {
      cwd: projectPath,
      exclude: (name) => /(^|[\\/])(node_modules|\.git)$/.test(name),
    },
  );
  const paths: string[] = [];
  for await (const file of files) paths.push(join(projectPath, file));

  return paths;
}

// Named after its content, because two summaries written at once can ask for other sections.
async function writeSchemaFile(schema: z.ZodType): Promise<string> {
  const content = toJsonSchema(schema);
  const hash = createHash('sha256').update(content).digest('hex').slice(0, 12);
  const path = join(DEVEYE_FOLDER, `summary-schema-${hash}.json`);
  await mkdir(DEVEYE_FOLDER, { recursive: true });
  await writeFile(path, content);

  return path;
}
