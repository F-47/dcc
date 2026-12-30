export const TOOLS = [
  {
    id: "claude-code",
    name: "Claude Code",
    command: "claude",
    version: "v2.1.90",
    plan: "Max plan",
    tokens: 1.5,
    unit: "M",
    unitLabel: "tokens in and out",
    sessions: 38,
    days: [2, 5, 3, 0, 1, 6, 8, 4, 5, 3, 0, 2, 7, 9, 6, 5, 4, 1, 0, 8, 5, 4, 7, 5, 2, 0, 9, 6, 7, 8],
    detail: "Cache: 84.2M read · 6.1M written",
    models: [
      { name: "claude-opus-5-6", tokens: "1.1M" },
      { name: "claude-sonnet-5-6", tokens: "392K" },
    ],
  },
  {
    id: "opencode",
    name: "OpenCode",
    command: "opencode",
    version: "v1.0.12",
    tokens: 275.8,
    unit: "K",
    unitLabel: "tokens in and out",
    sessions: 11,
    days: [0, 0, 6, 0, 0, 3, 0, 0, 5, 8, 0, 0, 4, 0, 0, 9, 0, 0, 6, 3, 0, 0, 0, 8, 0, 0, 5, 0, 7, 0],
    cost: "$4.18",
    models: [{ name: "kimi-k2", tokens: "275.8K" }],
  },
  {
    id: "codex",
    name: "Codex",
    command: "codex",
    version: "v0.63.0",
    plan: "Plus plan",
    tokens: 2.7,
    unit: "M",
    unitLabel: "tokens in and out",
    sessions: 17,
    days: [0, 2, 7, 3, 0, 0, 2, 5, 9, 8, 0, 0, 4, 9, 3, 6, 0, 0, 8, 5, 7, 2, 0, 0, 6, 4, 9, 3, 5, 0],
    detail: "Cache: 31.4M read · 0 written",
    models: [{ name: "gpt-5-codex", tokens: "2.7M" }],
  },
  { id: "antigravity", name: "Antigravity", command: "agy", version: "v1.4.0" },
] as const;

type TToolId = (typeof TOOLS)[number]["id"];

export const RULES: { id: TToolId; name: string; status: string; path: string; action?: string }[] = [
  {
    id: "claude-code",
    name: "Claude Code",
    status: "Your rules. The other tools can copy them.",
    path: "~/.claude/CLAUDE.md",
  },
  {
    id: "opencode",
    name: "OpenCode",
    status: "Reads Claude Code's rules, since it has no file of its own.",
    path: "~/.config/opencode/AGENTS.md",
  },
  {
    id: "codex",
    name: "Codex",
    status: "Copy of Claude Code's rules, out of date.",
    path: "~/.codex/AGENTS.md",
    action: "Update copy",
  },
];
