import { projectSummarySchema, type TAiToolId } from '@dcc/shared';
import { glob, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';
import { DCC_FOLDER } from '../agent-terminals/alerts/hook-files.js';

const CLAUDE_BUDGET_USD = 5;
const SECRET_FILES = ['.env*', '*.pem', '*.key'];

// Claude Code's validator only knows draft-07.
const SUMMARY_JSON_SCHEMA = JSON.stringify(
  z.toJSONSchema(projectSummarySchema, { target: 'draft-7' }),
);

type TSummaryRequest = {
  prompt: string;
  projectPath: string;
  model: string | null;
};

type TSummaryRun = { args: string[]; input?: string; env?: NodeJS.ProcessEnv };

type TSummaryReply = { summary?: unknown; error?: string };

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
});

const antigravityReplySchema = z.object({
  error: z.string().optional(),
  structured_output: z.unknown().optional(),
});

const openCodeEventSchema = z.object({
  type: z.string(),
  part: z.object({ text: z.string().optional() }).optional(),
  error: z.object({ message: z.string().optional() }).optional(),
});

export const SUMMARY_TOOLS: Record<TAiToolId, TSummaryTool> = {
  'claude-code': {
    prepare: ({ prompt, model }) => ({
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
        `--json-schema=${SUMMARY_JSON_SCHEMA}`,
        ...(model ? [`--model=${model}`] : []),
      ],
      input: prompt,
    }),
    read: (output) => {
      const reply = claudeReplySchema.parse(JSON.parse(output));
      if (reply.subtype === 'error_max_budget_usd') {
        return {
          error:
            'this summary used more than DCC allows for one run. Try a smaller model, such as Sonnet.',
        };
      }

      return reply.is_error
        ? { error: reply.result ?? reply.errors?.join(' ') ?? 'unknown reason' }
        : { summary: reply.structured_output };
    },
  },
  codex: {
    prepare: async ({ prompt, model }) => ({
      args: [
        'exec',
        '--sandbox=read-only',
        '--config=approval_policy=never',
        // Without a Windows sandbox, Codex refuses every command, even reading a file.
        ...(process.platform === 'win32'
          ? ['--config=windows.sandbox=unelevated']
          : []),
        '--ephemeral',
        '--ignore-user-config',
        '--ignore-rules',
        '--skip-git-repo-check',
        `--output-schema=${await writeSchemaFile()}`,
        ...(model ? [`--model=${model}`] : []),
        '-',
      ],
      input: `${prompt}\n\nOnly read files inside this folder, and never open ${SECRET_FILES.join(', ')} files.`,
    }),
    read: (output) => ({ summary: JSON.parse(output) }),
  },
  opencode: {
    prepare: ({ prompt, model }) => ({
      args: [
        'run',
        '--standalone',
        '--archived',
        '--format=json',
        ...(model ? [`--model=${model}`] : []),
      ],
      input: `${prompt}\n\nReply with only a JSON object that matches this JSON Schema, without a code block:\n${SUMMARY_JSON_SCHEMA}`,
      env: {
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
      const events = output
        .split('\n')
        .filter((line) => line.startsWith('{'))
        .map((line) => openCodeEventSchema.parse(JSON.parse(line)));
      const failure = events.find(({ type }) => type === 'error');
      if (failure) return { error: failure.error?.message ?? 'unknown reason' };

      const text = events.findLast(({ part }) => part?.text)?.part?.text ?? '';

      return {
        summary: JSON.parse(
          text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1),
        ),
      };
    },
  },
  antigravity: {
    prepare: async ({ prompt, projectPath, model }) => ({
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
        `--json-schema=${await writeSchemaFile()}`,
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

async function writeSchemaFile(): Promise<string> {
  const path = join(DCC_FOLDER, 'summary-schema.json');
  await mkdir(DCC_FOLDER, { recursive: true });
  await writeFile(path, SUMMARY_JSON_SCHEMA);

  return path;
}
