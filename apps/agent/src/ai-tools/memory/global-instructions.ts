import type {
  TAiToolId,
  TGlobalInstructions,
  TInstructionsStatus,
  TToolInstructions,
} from '@deveye/shared';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { nullIfMissing } from '../../common/file-checks.js';
import { configHome } from '../config-files/config-home.js';
import { codexHome } from '../history/codex/skill-uses.js';

const COPY_MARKER =
  '<!-- Copied by DevEye from ~/.claude/CLAUDE.md. Edit that file, then update this copy from DevEye. -->';

type TCopyTool = Exclude<TAiToolId, 'claude-code'>;

function claudeRulesPath(): string {
  return join(homedir(), '.claude', 'CLAUDE.md');
}

export function candidatePaths(tool: TCopyTool): string[] {
  const gemini = join(homedir(), '.gemini');

  switch (tool) {
    case 'opencode':
      return [join(configHome(), 'opencode', 'AGENTS.md')];
    case 'codex':
      return [
        join(codexHome(), 'AGENTS.override.md'),
        join(codexHome(), 'AGENTS.md'),
      ];
    case 'antigravity':
      return [
        join(gemini, 'GEMINI.md'),
        join(gemini, 'AGENTS.md'),
        join(gemini, 'config', 'GEMINI.md'),
        join(gemini, 'config', 'AGENTS.md'),
      ];
  }
}

function readOptional(path: string): Promise<string | null> {
  return readFile(path, 'utf8').catch(nullIfMissing);
}

async function findRulesFile(
  tool: TCopyTool,
): Promise<{ path: string; content: string | null }> {
  const paths = candidatePaths(tool);
  for (const path of paths) {
    const content = await readOptional(path);
    if (content?.trim()) return { path, content };
  }
  return { path: tool === 'codex' ? paths[1] : paths[0], content: null };
}

function copyOf(claudeRules: string): string {
  return `${COPY_MARKER}\n\n${claudeRules}`;
}

function statusOf(
  tool: TCopyTool,
  content: string | null,
  claudeRules: string | null,
): TInstructionsStatus {
  if (content === null) {
    return tool === 'opencode' && claudeRules ? 'claude-fallback' : 'missing';
  }
  if (!content.startsWith(COPY_MARKER)) return 'own';
  return claudeRules !== null &&
    content.replace(/\r\n/g, '\n') ===
      copyOf(claudeRules).replace(/\r\n/g, '\n')
    ? 'copy'
    : 'outdated-copy';
}

async function toolInstructions(
  tool: TCopyTool,
  claudeRules: string | null,
): Promise<TToolInstructions> {
  const { path, content } = await findRulesFile(tool);
  return { tool, path, status: statusOf(tool, content, claudeRules) };
}

export async function readGlobalInstructions(): Promise<TGlobalInstructions> {
  const claudePath = claudeRulesPath();
  const claudeRules = await readOptional(claudePath);
  const tools: TCopyTool[] = ['opencode', 'codex', 'antigravity'];

  return {
    claudePath,
    hasClaudeRules: Boolean(claudeRules?.trim()),
    tools: [
      {
        tool: 'claude-code',
        path: claudePath,
        status: claudeRules?.trim() ? 'source' : 'missing',
      },
      ...(await Promise.all(
        tools.map((tool) => toolInstructions(tool, claudeRules)),
      )),
    ],
  };
}

export async function copyClaudeRules(tool: TAiToolId): Promise<void> {
  if (tool === 'claude-code') {
    throw new ConflictException('Claude Code already reads its own rules');
  }

  const claudeRules = await readOptional(claudeRulesPath());
  if (!claudeRules?.trim()) {
    throw new NotFoundException('There is no ~/.claude/CLAUDE.md to copy');
  }

  const { path, content } = await findRulesFile(tool);
  if (statusOf(tool, content, claudeRules) === 'own') {
    throw new ConflictException(
      `${path} has rules of its own, so DevEye won't replace it`,
    );
  }

  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, copyOf(claudeRules), {
    flag: content === null ? 'wx' : 'w',
  });
}
