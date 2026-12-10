# Upcoming features

Planned features, worked on one at a time in the order below. When one merges, add it to **Done** with its date and delete its section; move any of its unfinished ideas to **Leftovers**.

## Status

| #   | Feature                  | Status      |
| --- | ------------------------ | ----------- |
| 1   | AI activity per project  | In progress |
| 2   | Skill health and cleanup | Idea        |
| 3   | MCP servers              | Idea        |
| 4   | AI agent runs            | Planned     |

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

## 3. MCP servers

List the MCP servers each tool has set up, read from their config files (Claude Code, OpenCode, Codex), with which tools have each one. Read-only first; syncing servers between tools later, like skills.

Open questions:

- Check each tool's config file locations and formats in their docs before building.
- Hide secrets in server settings (env vars, headers) when showing them.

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
- **AI workflows:** Antigravity (headless runs stop after step 1; its docs want a `/run-workflow` Python script, so test once in its window first); in a project Codex and Antigravity share `.agents/skills/`, so names can't differ there; edit an existing workflow; dcc runs a workflow itself and shows each step live (needs #4).

## Done

- Dashboard stats, code viewer and bookmarks: merged 2026-12-08.
- Workflows: merged 2026-12-08.
- AI tools and skills: merged 2026-12-08.
- AI usage and plan, install skills and subagents, with the AI area split into Overview, Skills and Subagents pages: merged 2026-12-09.
- Memory and global rules, and AI workflows for Claude Code, OpenCode and Codex: merged 2026-12-09.

## Dropped

- Dev server preview (an iframe of the running dev server beside its logs): dropped 2026-12-08.
