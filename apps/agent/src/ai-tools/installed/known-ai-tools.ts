import { AI_TOOL_NAMES, type TAiToolId } from '@deveye/shared';

export type TToolCommand = {
  shown: string;
  run: string;
};

// `folder` holds the files the prompt refers to, outside the project.
export type TStartPrompt = {
  prompt: string;
  folder: string;
  model: string | null;
};

export type TKnownAiTool = {
  id: TAiToolId;
  name: string;
  command: string;
  docsUrl: string;
  promptArgs: (start: TStartPrompt) => string[];
  install: { windows: TToolCommand; unix: TToolCommand };
};

export function same(command: string): TToolCommand {
  return { shown: command, run: command };
}

// Claude Code asks the user to trust every folder given with --add-dir. This only lets it read there.
function claudeReadRule(folder: string): string {
  const path = folder
    .replaceAll('\\', '/')
    .replace(/^([a-z]):/i, (_, drive: string) => `/${drive.toLowerCase()}`);
  return `Read(/${path}/**)`;
}

export const KNOWN_AI_TOOLS: TKnownAiTool[] = [
  {
    id: 'claude-code',
    name: AI_TOOL_NAMES['claude-code'],
    command: 'claude',
    docsUrl: 'https://code.claude.com/docs',
    promptArgs: ({ prompt, folder, model }) => [
      `--allowedTools=${claudeReadRule(folder)}`,
      ...modelArgs(model),
      prompt,
    ],
    install: {
      windows: {
        shown: 'irm https://claude.ai/install.ps1 | iex',
        run: 'powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://claude.ai/install.ps1 | iex"',
      },
      unix: same('curl -fsSL https://claude.ai/install.sh | bash'),
    },
  },
  {
    id: 'opencode',
    name: AI_TOOL_NAMES.opencode,
    command: 'opencode',
    docsUrl: 'https://opencode.ai/docs',
    // Only OpenCode's mini screen can start with a chosen model.
    promptArgs: ({ prompt, model }) => [
      ...(model ? ['mini', ...modelArgs(model)] : []),
      '--prompt',
      prompt,
    ],
    install: {
      windows: same('npm install -g @opencode/cli'),
      unix: same('curl -fsSL https://opencode.ai/v2/install | bash'),
    },
  },
  {
    id: 'codex',
    name: AI_TOOL_NAMES.codex,
    command: 'codex',
    docsUrl: 'https://developers.openai.com/codex',
    promptArgs: ({ prompt, model }) => [...modelArgs(model), prompt],
    install: {
      windows: same('npm install -g @openai/codex'),
      unix: same('curl -fsSL https://chatgpt.com/codex/install.sh | sh'),
    },
  },
  {
    id: 'antigravity',
    name: AI_TOOL_NAMES.antigravity,
    command: 'agy',
    docsUrl: 'https://antigravity.google/docs/cli',
    promptArgs: ({ prompt, folder, model }) => [
      '--add-dir',
      folder,
      ...modelArgs(model),
      '--prompt-interactive',
      prompt,
    ],
    install: {
      windows: {
        shown: 'irm https://antigravity.google/cli/install.ps1 | iex',
        run: 'powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://antigravity.google/cli/install.ps1 | iex"',
      },
      unix: same('curl -fsSL https://antigravity.google/cli/install.sh | bash'),
    },
  },
];

export function installFor(tool: TKnownAiTool): TToolCommand {
  return process.platform === 'win32'
    ? tool.install.windows
    : tool.install.unix;
}

function modelArgs(model: string | null): string[] {
  return model ? [`--model=${model}`] : [];
}
