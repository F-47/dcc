# Upcoming features

Planned features, worked on one at a time in the order below. When one merges, add it to **Done** with its date and delete its section; move any of its unfinished ideas to **Leftovers**.

## Status

| #   | Feature                  | Status  |
| --- | ------------------------ | ------- |
| 2   | Skill health and cleanup | Idea    |
| 4   | AI agent runs            | Planned |
| 6   | AI session browser       | Idea    |
| 9   | AI usage alerts          | Idea    |
| 15  | Desktop app updater      | Planned |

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
- Don't pass prompts through `runAiTool`: npm's `.cmd` shims run with `shell: true`, where Node doesn't escape args, so `cmd.exe` would read `&`, `|` or `"` in a prompt as commands. Use `node-pty` (used by the embedded terminal) or escape the args.

## 6. AI session browser

Past AI sessions per project, read from the history files the usage scan already reads:

- List: first prompt as the title, date, branch, tool, tokens and number of files touched.
- Detail: the conversation as a chat, tool calls folded into one line ("Edited `foo.ts`", "Ran `pnpm test`"), and the files the session edited with each edit's before and after. Label it "edits made in this session", not a diff: an edit may have been rejected or reverted since.
- Search across all past prompts and answers.
- Resume: open the session in the embedded agent terminal: `claude --resume <id>`, `codex resume <id>`, `opencode --session <id>`.

## 9. AI usage alerts

Limits like "Claude Code over 2M tokens a day" or "one session over 500k", stored in SQLite. The agent re-checks usage every few minutes (the history cache only re-reads changed files), sends a Socket.IO event when a limit is crossed, and the web shows a toast, plus a browser notification when the tab isn't focused. Alerts count tokens used, not the plan's real rate limit, which isn't stored locally.

## 15. Desktop app updater

DCC finds a new release, asks, then updates itself and restarts. Build it before giving the app to users: a copy without the updater can only be updated by installing the new version by hand.

Plan:

- Use Tauri's official updater plugin (`tauri-plugin-updater`). It downloads the new installer and checks its signature.
- Check on start and from a "Check for updates" item in the tray menu, then ask with a native dialog. Rust does all of it, so the web app still can't call Tauri.
- Warn about running terminals first, like **Quit DCC** does.
- Stop the agent and its terminals in the plugin's `on_before_exit`. On Windows the plugin ends the app without the normal exit event, and the installer can't replace `node.exe` while the agent or the terminal host still runs it.
- Give the app a real version. The updater compares versions, and `Cargo.toml` stays at `0.1.0` today.
- Test a real update from one installed version to the next, with terminals and dev servers running.

Open questions:

- Where to host updates: the GitLab project is private, so installed apps can't download from it, and an access token must not ship inside the app. Options: a public releases-only project on NIX's GitLab, a public GitHub repo, or an internal HTTPS server.
- Where to keep the private signing key and its backup. Without it, installed apps can't accept any new update. This key is separate from a Windows code-signing certificate, so SmartScreen warnings stay.
- Build releases by hand at first, or in CI on a Windows runner.

## Leftovers

Ideas left open by features that are done, for when one becomes worth doing.

- **Integration tests:** exercise a real SSH server and key when an isolated test server is available; cover workflow steps opened in a separate window; run the browser journey against the full production bootstrap, including host, origin and CSRF checks. Verify the new integration and browser jobs on their first GitLab pipeline.
- **Embedded terminal:** resume past AI sessions (see AI session browser); the 100 KB redraw can start mid escape code.
- **AI permissions:** fill in the missing sources and settings below.
  - Claude Code: managed (`C:\Program Files\ClaudeCode\managed-settings.json`, `/Library/Application Support/ClaudeCode/`, `/etc/claude-code/`), then the project's `.claude/settings.local.json`, `.claude/settings.json`, then `~/.claude/settings.json`. `allow` / `ask` / `deny` lists from every file add up; deny beats ask beats allow, whatever the file. `defaultMode` comes from the highest file that sets it, but `auto` and `bypassPermissions` are ignored in project files. Allow rules in the shared project file wait until the folder is trusted (`hasTrustDialogAccepted` in `~/.claude.json`). Hooks from every file add up. Hook commands and URLs are masked like MCP args. Not read yet: `managed-settings.d/*.json`, the Windows registry policy, `disableAllHooks`, `additionalDirectories`.
  - Codex: `approval_policy` (`on-request`, `never`, or a `granular` table; `untrusted` is retired, `on-failure` deprecated), `sandbox_mode` (`read-only`, `workspace-write`, `danger-full-access`), `default_permissions` and `[sandbox_workspace_write]`, each from the highest file that sets it: the project's `.codex/`, then `CODEX_HOME` (`~/.codex`), then the system folder (`/etc/codex`, `%ProgramData%\OpenAI\Codex`). The project's config, rules and hooks only load when `[projects."<path>"] trust_level = "trusted"`; until then they show as waiting. Rules are `prefix_rule(pattern = [...], decision = "allow" | "prompt" | "forbidden")` calls in `rules/*.rules` (Starlark); the strictest match wins. Hooks come from `hooks.json` and inline `[hooks]`, with `commandWindows` on Windows. Not read yet: `requirements.toml`, what a `[permissions.<name>]` profile allows (only its name shows), whether each hook is trusted (`[hooks.state]` hashes), and `.codex/` folders below the project root.
  - OpenCode: both the current `permissions` list of `{ action, resource, effect }` rules (with `agents.<id>.permissions`) and the deprecated `permission` block (one effect for everything, or per tool an effect or a pattern map, with `agent.<name>.permission`), plus deprecated `tools: { name: false }` switches, shown as blocked. Rules are shown in the order OpenCode checks them, because the last match wins: files in load order (global `~/.config/opencode/`, project root, `.opencode/`, then managed: `%ProgramData%\opencode`, `/Library/Application Support/opencode`, `/etc/opencode`), then every agent rule. With no rule, everything is allowed except reading `.env` files. Not read yet: config files in parent folders above the project, and the separate `policies` key.

- **Dashboard stats:** lines added and removed this week (`git log --shortstat`); most active project and busiest hour; projects not opened for 30+ days; dev server uptime and workflow runs (needs an `ActivityEvent` table).
- **Code viewer:** rendered Markdown with a source toggle (needs a Markdown library and HTML sanitizing); open a changed file from Git changes with its lines highlighted; a `git blame` toggle; a full-screen reading mode.
- **Bookmarks:** colors or tags with a dashboard filter; follow renames Git reports.
- **Workflows:** a "keep going on failure" option; Docker steps (start or stop containers); a Run button on the dashboard.
- **AI tools and skills:** Gemini CLI, Copilot CLI and other tools; Claude Code plugin skills and nested project skills (`apps/web/.claude/skills`).
- **AI usage:** a card ranking projects by usage; plan rate-limit progress isn't stored locally, so not for now.
- **Install skills:** update installed skills (`npx skills update`) and mark which came from the registry; show the skills.sh leaderboard when search is empty; use a GitHub token from Git accounts for repo checks.
- **Subagents:** edit existing subagents from dcc (today: delete and create again); "write it with AI" once AI agent runs (#4) exist.
- **Memory and global rules:** `@imports` in `CLAUDE.md` are copied as plain text; memory folders of deleted projects can't be mapped back to a path; `autoMemoryDirectory` and `CLAUDE_CODE_PROJECT_DIR_NAME` overrides aren't read.
- **MCP servers:** a "Check connections" button that runs `claude mcp list` and shows ✔ or ✘ per server (on demand: it starts every stdio server); syncing servers between tools, like skills; servers from Antigravity and Claude Code plugins aren't read; removed claude.ai connectors still show (`claudeAiMcpEverConnected`).
- **AI workflows:** Antigravity (headless runs stop after step 1; its docs want a `/run-workflow` Python script, so test once in its window first); in a project Codex and Antigravity share `.agents/skills/`, so names can't differ there; dcc runs a workflow itself and shows each step live (needs #4).

## Done

- AI activity per project: merged 2026-12-09.
- AI permissions viewer for Claude Code, Codex and OpenCode: merged 2026-12-10.
- Embedded agent terminal and alerts: merged 2026-12-11.

- Dashboard stats, code viewer and bookmarks: merged 2026-12-08.
- Workflows: merged 2026-12-08.
- AI tools and skills: merged 2026-12-08.
- AI usage and plan, install skills and subagents, with the AI area split into Overview, Skills and Subagents pages: merged 2026-12-09.
- Memory and global rules, and AI workflows for Claude Code, OpenCode and Codex: merged 2026-12-09.
- MCP servers, a read-only list per tool for the user and each project: merged 2026-12-10.

## Dropped

- Dev server preview (an iframe of the running dev server beside its logs): dropped 2026-12-08.
- Daily report (today's commits and finished todos across projects): dropped 2026-12-23.
