import {
  AI_TOOL_NAMES,
  toSummaryPrompt,
  toSummarySchema,
  type TAiToolId,
  type TProjectSummary,
  type TStartHere,
  type TSummaryUsage,
  type TWriteSummary,
} from '@deveye/shared';
import { stat } from 'node:fs/promises';
import { isAbsolute, relative, resolve } from 'node:path';
import { runAiTool } from '../ai-tools/installed/installed-ai-tools.js';
import { SUMMARY_TOOLS } from './summary-tools.js';

const TIMEOUT_MINUTES = 10;
const MAX_OUTPUT_BYTES = 20_000_000;

export class SummaryError extends Error {}

export async function writeSummary(
  { tool, model, sections }: TWriteSummary,
  toolPath: string,
  projectPath: string,
): Promise<{ summary: TProjectSummary; usage: TSummaryUsage | null }> {
  const { prepare, read } = SUMMARY_TOOLS[tool];
  const schema = toSummarySchema(sections);
  const { args, input, env } = await prepare({
    prompt: toSummaryPrompt(sections),
    schema,
    projectPath,
    toolPath,
    model,
  });

  const output = await runAiTool(toolPath, args, TIMEOUT_MINUTES * 60_000, {
    cwd: projectPath,
    input,
    env,
    maxBuffer: MAX_OUTPUT_BYTES,
  }).catch((error: { killed?: boolean; stdout?: string; stderr?: string }) => {
    if (error.killed) {
      throw new SummaryError(
        `${AI_TOOL_NAMES[tool]} took longer than ${TIMEOUT_MINUTES} minutes.`,
      );
    }
    if (error.stdout) return error.stdout;

    const reason = error.stderr?.trim().split(/\r?\n/).at(-1);
    if (reason) throw toStopped(tool, reason);
    throw error;
  });

  const reply = read(output);
  if (reply.error) throw toStopped(tool, reply.error);

  const summary = schema.parse(reply.summary);

  if (summary.startHere) {
    summary.startHere = await keepRealFiles(projectPath, summary.startHere);
  }

  return { summary, usage: reply.usage ?? null };
}

// The AI can misremember a path, and these are shown as links.
async function keepRealFiles(
  projectPath: string,
  files: TStartHere,
): Promise<TStartHere> {
  const found = await Promise.all(
    files.map(async (file) => {
      const fullPath = resolve(projectPath, file.path);
      const path = relative(projectPath, fullPath).replaceAll('\\', '/');
      const isFile =
        !path.startsWith('..') &&
        !isAbsolute(path) &&
        (await stat(fullPath).then(
          (entry) => entry.isFile(),
          () => false,
        ));

      return isFile ? [{ ...file, path }] : [];
    }),
  );

  return found.flat();
}

function toStopped(tool: TAiToolId, reason: string) {
  return new SummaryError(
    `${AI_TOOL_NAMES[tool]} stopped: ${reason.slice(0, 300)}`,
  );
}
