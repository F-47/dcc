import type { TAiToolId, TSubagent } from '@deveye/shared';

type TBuiltInSubagent = {
  tool: TAiToolId;
  name: string;
  description: string;
};

// Built into each tool's program, so there is no file to read; taken from each tool's docs (checked 2026-12-09).
const BUILT_IN_SUBAGENTS: TBuiltInSubagent[] = [
  {
    tool: 'claude-code',
    name: 'Explore',
    description: 'Read-only file discovery and codebase search.',
  },
  {
    tool: 'claude-code',
    name: 'Plan',
    description:
      'Gathers codebase context for plan mode, without changing files.',
  },
  {
    tool: 'claude-code',
    name: 'general-purpose',
    description:
      'All tools, for complex work that both explores and changes code.',
  },
  {
    tool: 'opencode',
    name: 'general',
    description: 'Research and multi-step work with broad tool access.',
  },
  {
    tool: 'opencode',
    name: 'explore',
    description: 'Read-only search through code and web sources.',
  },
  {
    tool: 'codex',
    name: 'default',
    description: 'The general-purpose fallback agent.',
  },
  {
    tool: 'codex',
    name: 'worker',
    description: 'Execution-focused, for implementation and fixes.',
  },
  {
    tool: 'codex',
    name: 'explorer',
    description: 'Read-heavy codebase exploration.',
  },
  {
    tool: 'antigravity',
    name: 'research',
    description: 'Read-only codebase research and navigation.',
  },
  {
    tool: 'antigravity',
    name: 'browser',
    description: 'Opens web pages for UI checks, screenshots and console logs.',
  },
  {
    tool: 'antigravity',
    name: 'self',
    description: 'A copy of the main agent, with the same prompt and tools.',
  },
];

export function builtInSubagents(): TSubagent[] {
  return BUILT_IN_SUBAGENTS.map((agent) => ({
    id: `built-in-${agent.tool}-${agent.name.toLowerCase()}`,
    name: agent.name,
    description: agent.description,
    scope: 'global',
    builtIn: true,
    tools: [agent.tool],
    files: [],
  }));
}
