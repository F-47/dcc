# Upcoming features

Planned features, worked on one at a time in the order below. When one merges, add it to **Done** with its date and delete its section; move any of its unfinished ideas to **Leftovers**.

## Status

| #   | Feature                  | Status      |
| --- | ------------------------ | ----------- |
| 1   | AI activity per project  | In progress |
| 2   | Skill health and cleanup | Idea        |
| 4   | AI agent runs            | Planned     |
| 5   | AI permissions viewer    | In progress |
| 6   | AI session browser       | Idea        |
| 7   | Embedded agent terminal  | In progress |
| 8   | Daily report             | Idea        |
| 9   | AI usage alerts          | Idea        |

## 1. AI activity per project

**Status:** In progress. Token usage per project merged 2026-12-09: the project's AI tab has a Usage section, `GET /projects/:id/ai/tools/usage?days=`, counting sessions started inside the project folder (Claude Code `cwd`, OpenCode session `directory`, Codex thread `cwd`). Codex stores some folders as `\?C:...`; the folder check strips that prefix. Skill uses per project already existed.

How much each project uses AI: sessions and skill uses per project over the last 30 days, split by tool. Both Claude Code and OpenCode record the folder each session ran in, and the usage scan already reads them.

Open questions:

- A card on the AI page ranking projects by usage?

## 2. Skill health and cleanup

Warnings on the AI page for skills that are likely broken or forgotten, with a cleanup view:

- `SKILL.md` with no `description` (tools pick skills by their description).
- Duplicates: two skills with the same name in different folders, or the same skill copied instead of linked.
- Links that point to a folder that no longer exists.
- Unused skills, from the usage counts, with a "clean up" list to delete several at once (deleting moves to `.trash`).

## 4. AI agent runs

Use the AI agent CLI the user already has installed (Claude Code, Codex, Gemini CLI, …) from inside dcc, with their own login and subscription. dcc stores no API keys.

Decisions:

- Detect installed agents the way `editors/installed-editors.ts` detects editors: a known list plus `findExecutable`.
- Run them headless from the agent in the project's folder, and stream the output over Socket.IO:
  - Claude Code: `claude -p "<prompt>" --output-format stream-json`
  - Codex: `codex exec "<prompt>"`
  - Gemini CLI: `gemini -p "<prompt>"`
- One adapter per CLI turns its output into a shared event shape (text, tool call, done, error) in `@dcc/shared`.

Places to use it:

- A "Run" panel: pick a project, a tool and a prompt, or "run this skill", and watch the output stream live.
- A chat panel scoped to the current project.
- Commit message from the staged diff.
- "Explain this error" on dev server logs and failed workflow steps.
- "Explain this file" in the code viewer.

Open questions:

- Permissions: start read-only (Claude Code `--permission-mode plan`, Codex `--sandbox read-only`), and decide later whether agents may edit files.
- Keep the conversation between messages (`claude --resume`, `codex exec resume`) or start fresh each time?
- Check each CLI's current flags before building; they change often.
- Don't pass prompts through `runAiTool`: npm's `.cmd` shims run with `shell: true`, where Node doesn't escape args, so `cmd.exe` would read `&`, `|` or `"` in a prompt as commands. Use `node-pty` (#7) or escape the args.

## 5. AI permissions viewer

**Status:** In progress. Built for Claude Code, Codex and OpenCode, not merged yet: the project's AI area has a Permissions page, `GET /projects/:id/ai/permissions`.

Per project, show what each AI tool may do without asking, merged from every file that sets it, with the file each rule comes from. Read-only, like MCP servers.

How each tool merges them (checked against the docs, 2026-12-10):

- Claude Code: managed (`C:\Program Files\ClaudeCode\managed-settings.json`, `/Library/Application Support/ClaudeCode/`, `/etc/claude-code/`), then the project's `.claude/settings.local.json`, `.claude/settings.json`, then `~/.claude/settings.json`. `allow` / `ask` / `deny` lists from every file add up; deny beats ask beats allow, whatever the file. `defaultMode` comes from the highest file that sets it, but `auto` and `bypassPermissions` are ignored in project files. Allow rules in the shared project file wait until the folder is trusted (`hasTrustDialogAccepted` in `~/.claude.json`). Hooks from every file add up. Hook commands and URLs are masked like MCP args. Not read yet: `managed-settings.d/*.json`, the Windows registry policy, `disableAllHooks`, `additionalDirectories`.
- Codex: `approval_policy` (`on-request`, `never`, or a `granular` table; `untrusted` is retired, `on-failure` deprecated), `sandbox_mode` (`read-only`, `workspace-write`, `danger-full-access`), `default_permissions` and `[sandbox_workspace_write]`, each from the highest file that sets it: the project's `.codex/`, then `CODEX_HOME` (`~/.codex`), then the system folder (`/etc/codex`, `%ProgramData%\OpenAI\Codex`). The project's config, rules and hooks only load when `[projects."<path>"] trust_level = "trusted"`; until then they show as waiting. Rules are `prefix_rule(pattern = [...], decision = "allow" | "prompt" | "forbidden")` calls in `rules/*.rules` (Starlark); the strictest match wins. Hooks come from `hooks.json` and inline `[hooks]`, with `commandWindows` on Windows. Not read yet: `requirements.toml`, what a `[permissions.<name>]` profile allows (only its name shows), whether each hook is trusted (`[hooks.state]` hashes), and `.codex/` folders below the project root.
- OpenCode: both the current `permissions` list of `{ action, resource, effect }` rules (with `agents.<id>.permissions`) and the deprecated `permission` block (one effect for everything, or per tool an effect or a pattern map, with `agent.<name>.permission`), plus deprecated `tools: { name: false }` switches, shown as blocked. Rules are shown in the order OpenCode checks them, because the last match wins: files in load order (global `~/.config/opencode/`, project root, `.opencode/`, then managed: `%ProgramData%\opencode`, `/Library/Application Support/opencode`, `/etc/opencode`), then every agent rule. With no rule, everything is allowed except reading `.env` files. Not read yet: config files in parent folders above the project, and the separate `policies` key.

## 6. AI session browser

Past AI sessions per project, read from the history files the usage scan already reads:

- List: first prompt as the title, date, branch, tool, tokens and number of files touched.
- Detail: the conversation as a chat, tool calls folded into one line ("Edited `foo.ts`", "Ran `pnpm test`"), and the files the session edited with each edit's before and after. Label it "edits made in this session", not a diff: an edit may have been rejected or reverted since.
- Search across all past prompts and answers.
- Resume: open the session in the embedded agent terminal (#7): `claude --resume <id>`, `codex resume <id>`, `opencode --session <id>`.

## 7. Embedded agent terminal

**Status:** In progress. A Terminal button in the header raises a drawer from the bottom on any page. Inside a project it starts an installed AI tool there, one tab per session (tool and project). Outside a project, open terminals are listed under the sidebar's Workspace items, and clicking one raises the drawer on it. `GET /ai/terminals` lists every session, `POST /projects/:id/ai/terminals` starts one, `DELETE /ai/terminals/:sessionId` stops it, plus the `terminal:*` socket events. Up to 8 run at once; sessions are lost when the agent restarts.

Run the interactive AI CLIs inside dcc instead of an external window. The interactive half of #4; one-shot jobs stay headless.

- Agent: `node-pty` starts the CLI in a pseudo-terminal (ConPTY on Windows) in the project folder; pipes don't work, the CLIs need a real terminal. It's native like `better-sqlite3`, so add it to `onlyBuiltDependencies`, and check it installs on Windows first.
- Web: `@xterm/xterm` with `@xterm/addon-fit` draws it; Socket.IO carries `output`, `input`, `resize` and `exit`.
- The process keeps running when you lower the drawer or change pages; the agent keeps the last ~100 KB of output so the tab redraws on return. Closing the tab or stopping the agent kills it.
- node-pty 1.1.0 (pinned) ships prebuilt Windows binaries, so it needs no compiler. On Windows its `kill()` crashes a helper process, and a pty that exits keeps a worker thread open (`dispose()` isn't implemented). So dcc stops a session with `taskkill /T /F`, then closes the worker itself after exit (`pty-host/cleanup.ts`). Recheck this before upgrading node-pty.
- Adding a native package re-runs `better-sqlite3`'s install, which fails with `EBUSY` while `dev:agent` is running: stop it first.
- Alerts: every hook runs `~/.dcc/dcc-alert-hook.mjs` with node's absolute path (on Windows through `~/.dcc/dcc-alert-hook.cmd`), which posts only the fields dcc needs to `POST /api/ai/terminals/alerts` with a per-terminal HMAC token from env vars. Alert kinds are `waiting`, `done` and `failed`; the agent keeps the latest one per terminal and clears it on real typing, on opening the terminal, or when it exits. The web shows a toast, a status dot, a count in the tab title, a sound for `waiting` and `failed`, and a browser notification when the tab is hidden or you've been away 3 minutes. Each AI tool card on the AI page turns its alerts on or off, and "Set up all alerts" does the rest.
  - Claude Code: started with `--settings ~/.dcc/claude-alert-hooks.json` (`Notification`, `PreToolUse` for `AskUserQuestion`, `Stop`, `StopFailure`); never touches Claude's own config. Turning it off writes `~/.dcc/claude-alerts-off`.
  - Codex: `Stop` and `PermissionRequest` in `~/.codex/hooks.json`. dcc starts it with `--no-daemon`, without which its hooks run in a shared server that lacks the terminal's environment.
  - OpenCode and Antigravity: the plugin `~/.config/opencode/plugins/dcc-alerts.js` and `Stop` in `~/.gemini/config/hooks.json`. Neither sees the terminal's environment, so they post the session's folder with the token from `~/.dcc/alert-endpoint.json`, and dcc matches it to that tool's terminal in that folder.
- Only known AI CLIs, PowerShell or cmd (found with `findCommand`), with arguments built by the agent, never a command sent from the browser (`plan.md`). Workflow rows set to run in a terminal type their saved command into a cmd session. Keep the external terminal as a button. Not done yet: resume a past session (#6), the 100 KB redraw can start mid escape code.

## 8. Daily report

Today's work across all projects: commits from `git log --all --since=<today> --author=<me>` in each project plus todos finished today, as a flat list with a Copy button. Later, "Summarize with AI" runs a headless agent (#4) to turn it into a short past-tense bullet list.

## 9. AI usage alerts

Limits like "Claude Code over 2M tokens a day" or "one session over 500k", stored in SQLite. The agent re-checks usage every few minutes (the history cache only re-reads changed files), sends a Socket.IO event when a limit is crossed, and the web shows a toast, plus a browser notification when the tab isn't focused. Alerts count tokens used, not the plan's real rate limit, which isn't stored locally.

## Leftovers

Ideas left open by features that are done, for when one becomes worth doing.

- **Dashboard stats:** lines added and removed this week (`git log --shortstat`); most active project and busiest hour; projects not opened for 30+ days; dev server uptime and workflow runs (needs an `ActivityEvent` table).
- **Code viewer:** rendered Markdown with a source toggle (needs a Markdown library and HTML sanitizing); open a changed file from Git changes with its lines highlighted; a `git blame` toggle; a full-screen reading mode.
- **Bookmarks:** colors or tags with a dashboard filter; follow renames Git reports.
- **Workflows:** a "keep going on failure" option; Docker steps (start or stop containers); a Run button on the dashboard.
- **AI tools and skills:** Gemini CLI, Copilot CLI and other tools; Claude Code plugin skills and nested project skills (`apps/web/.claude/skills`).
- **AI usage:** group usage by model as well as tool (OpenCode mixes providers); plan rate-limit progress isn't stored locally, so not for now.
- **Install skills:** update installed skills (`npx skills update`) and mark which came from the registry; show the skills.sh leaderboard when search is empty; use a GitHub token from Git accounts for repo checks.
- **Subagents:** edit existing subagents from dcc (today: delete and create again); "write it with AI" once AI agent runs (#4) exist.
- **Memory and global rules:** `@imports` in `CLAUDE.md` are copied as plain text; memory folders of deleted projects can't be mapped back to a path; `autoMemoryDirectory` and `CLAUDE_CODE_PROJECT_DIR_NAME` overrides aren't read.
- **MCP servers:** a "Check connections" button that runs `claude mcp list` and shows ✔ or ✘ per server (on demand: it starts every stdio server); syncing servers between tools, like skills; servers from Antigravity and Claude Code plugins aren't read; removed claude.ai connectors still show (`claudeAiMcpEverConnected`).
- **AI workflows:** Antigravity (headless runs stop after step 1; its docs want a `/run-workflow` Python script, so test once in its window first); in a project Codex and Antigravity share `.agents/skills/`, so names can't differ there; edit an existing workflow; dcc runs a workflow itself and shows each step live (needs #4).

## Done

- Dashboard stats, code viewer and bookmarks: merged 2026-12-08.
- Workflows: merged 2026-12-08.
- AI tools and skills: merged 2026-12-08.
- AI usage and plan, install skills and subagents, with the AI area split into Overview, Skills and Subagents pages: merged 2026-12-09.
- Memory and global rules, and AI workflows for Claude Code, OpenCode and Codex: merged 2026-12-09.
- MCP servers, a read-only list per tool for the user and each project: merged 2026-12-10.

## Dropped

- Dev server preview (an iframe of the running dev server beside its logs): dropped 2026-12-08.
