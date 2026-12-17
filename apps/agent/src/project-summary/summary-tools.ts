import { projectSummarySchema, type TAiToolId } from '@dcc/shared';
import { z } from 'zod';

const CLAUDE_BUDGET_USD = 5;
const SECRET_FILES = ['.env*', '*.pem', '*.key'];

// Claude Code's validator only knows draft-07.
const SUMMARY_JSON_SCHEMA = JSON.stringify(
  z.toJSONSchema(projectSummarySchema, { target: 'draft-7' }),
);

type TSummaryRequest = {
  prompt: string;
  model: string | null;
};

type TSummaryRun = { args: string[]; input?: string };

type TSummaryReply = { summary?: unknown; error?: string };

type TSummaryTool = {
  prepare: (request: TSummaryRequest) => TSummaryRun;
  read: (output: string) => TSummaryReply;
};

const claudeReplySchema = z.object({
  is_error: z.boolean(),
  subtype: z.string().optional(),
  result: z.string().optional(),
  errors: z.array(z.string()).optional(),
  structured_output: z.unknown().optional(),
});

export const SUMMARY_TOOLS: Partial<Record<TAiToolId, TSummaryTool>> = {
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
};
