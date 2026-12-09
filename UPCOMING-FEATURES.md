# Upcoming features

Planned features, worked on one at a time in the order below. Move a feature to **Done** with its date once it merges, and delete it when the next one starts.

## Status

| #   | Feature                  | Status      |
| --- | ------------------------ | ----------- |
| 1   | Dashboard stats          | Done        |
| 2   | Code viewer              | Done        |
| 3   | Bookmarks                | Done        |
| 4   | Workflows                | Done        |
| 5   | AI tools and skills      | Done        |
| 6   | AI usage and plan        | Done        |
| 7   | AI activity per project  | In progress |
| 8   | Skill health and cleanup | Idea        |
| 9   | Install skills           | Done        |
| 10  | MCP servers              | Idea        |
| 11  | AI agent runs            | Planned     |
| 12  | Subagents                | Done        |
| 13  | Memory and global rules  | In review   |
| 14  | AI workflows             | In review   |

## 1. Dashboard stats

A "Stats" section on `/`, between the `WorkspaceSummary` chips and Recent projects. Hidden when there are no projects.

Layout:

```
[ heatmap — 12 weeks ··································· ]
[ commits this week ] [ streak ]          [ languages      ]
[ not saved anywhere          ] [ todos                    ]
```

3 columns on wide screens, 2 on medium, 1 on narrow.

Cards:

- **Heatmap**: 12 weeks × 7 days, a CSS grid with no chart library. Five shades: none, then quartiles of your own days that have commits. Hover shows the date and count.
- **Commits this week**: count, and the change from last week ("▲ 8 vs last week").
- **Streak**: current and best within the 12 weeks ("Current 4 days · Best 11"). A streak stays alive until today ends without a commit.
- **Not saved anywhere**: projects with uncommitted changes, or whose current branch has commits not pushed (no upstream counts as not pushed). Each row links to that project's Git changes.
- **Todos**: "done this week: N", then the overdue list.
- **Languages**: one count per project from `ProjectMetadata.language`, falling back to its packages' languages for monorepos. Horizontal bars, top 5 plus "Other".

Rules:

- Only your commits count: author email matches any Git account email in dcc or the global `user.email`, ignoring case.
- Commits come from local and remote-tracking branches (`git log --branches --remotes --no-merges`), each counted once. Not `--all`: it would count the commits inside stashes.
- "This week" is the calendar week starting Monday, in the computer's timezone.
- Lists show at most 5 rows, then "and N more".
- A card with no data shows a short friendly line ("No overdue todos 🎉") instead of disappearing.

Agent:

- One endpoint, `GET /stats`, returning every card, with its schema in `@dcc/shared`.
- Results are cached in memory for 5 minutes; `?fresh=true` skips the cache. dcc never commits, pushes or pulls itself, so nothing else clears it.
- Git runs in at most 4 repos at a time.
- A repo that fails (missing folder, Git error) is skipped, and the response says how many were skipped.

Web:

- The section shows "Updated 2 min ago" and a refresh button that skips the cache.

Later:

- Lines added and removed this week (`git log --shortstat`).
- Most active project, busiest hour of the day.
- Projects not opened for 30+ days (`lastOpenedAt`).
- Dev server uptime and workflow runs (needs an `ActivityEvent` table).

## 2. Code viewer

Read-only file tree and file view inside a project, at `/projects/:id/code/*path`, reached from a new "Code" tab in the project navigation.

Files listed:

- Git repos: tracked and untracked files, ignored ones hidden (`git ls-files --cached --others --exclude-standard`).
- Other folders: read from disk, hiding `node_modules`, `.git`, `dist` and `build`.

Page:

- Resizable tree on the left (shadcn `resizable`, which remembers its width), the file on the right, breadcrumbs for the path above it.
- The tree loads one folder at a time. It expands the open file's folders and highlights the file; other expanded folders stay open while browsing but not across reloads.
- With no file open: the README if there is one, otherwise "Pick a file or press Ctrl+P".
- `Ctrl+P` opens quick open: a dialog with Base UI `Autocomplete` over every file path, ranked by `fuzzysort`.
- Line numbers; `#L10` and `#L10-L20` highlight and scroll to lines, and clicking a line number sets them.

File view:

- Shiki runs in the browser, loading each language's grammar on demand. Light and dark themes (`github-light`, `github-dark`) follow dcc's theme through CSS variables.
- Over 1 MB: refused. Over about 200 KB or 5,000 lines: plain text with line numbers, no highlighting.
- Images (png, jpg, svg, webp) show as a preview. Other binary files show "Binary file, N KB".

Agent:

- A new `files` module; `resolveRepositoryFile` moves from `editors/` to `common/`, so no path can leave the project.
- `GET projects/:id/files?dir=…`: one folder's entries, folders first.
- `GET projects/:id/files/paths`: every file path, for quick open.
- `GET projects/:id/files/content?path=…`: text, size and a binary flag.
- `GET projects/:id/files/raw?path=…`: the file's bytes with their content type, for images. The agent only accepts a Bearer header, so the web app fetches it as a blob and shows it as a data URL; a plain `<img src>` would get a 401.
- Nothing is stored in the database.

Git rows: each changed file on Git changes and Git overview has "View in dcc" and "Open in {editor}" buttons.

New packages: `shiki`, `react-resizable-panels` (through shadcn), `fuzzysort`, all in the web app.

Later:

- Rendered Markdown with a source toggle (needs a Markdown library and HTML sanitizing).
- Open a changed file from `git-changes` with its changed lines highlighted.
- A `git blame` toggle.
- A full-screen toggle that hides the sidebar while reading code.

## 3. Bookmarks

Mark a file or a range of lines to come back to it later, and reach it fast from the dashboard.

What a bookmark is:

- A file, or a line range. The bookmark reopens at its lines, highlighted.
- An optional note, up to 200 characters ("fix this later", "auth flow starts here").
- Schema: `Bookmark { id, projectId, path, startLine?, endLine?, note?, createdAt }`, deleted with its project.

Adding one:

- One click on a star adds or removes it. No dialog: the "Bookmarked" toast has an "Add note" button, and "Bookmark removed" has "Undo".
- Files: a star in the code viewer's file header, one on each tree row (shown on hover), and one next to "View in dcc" on changed-file rows.
- Lines: a star in the gutter of each line (shown on hover). Starring a line inside a selection (click a line number, shift-click another) bookmarks the whole range. Bookmarked lines keep a gold star on their first line.
- The Code tab with no file open explains all of this next to the "click a file" hint.

Where they show:

- A "Bookmarks" card on the dashboard: the 5 most recent, then "and N more".
- A section on the project overview with that project's bookmarks.
- A gold star on bookmarked files in the code tree.
- At the top of the Ctrl+P list before anything is typed, with a star.

Rules:

- A bookmark whose file was moved or deleted stays, marked "file not found", with a remove button.
- Editing a bookmark changes only its note; to change the lines, bookmark the new range.

Later:

- Colors or tags to group bookmarks (e.g. "todo", "reference", "bug"), with a filter on the dashboard card.
- Follow renames: when Git reports a rename, move the bookmark to the new path.

## 4. Workflows

A saved, named list of rows that runs with one click, for example "Start dcc": the agent, then the web app.

What a row is:

- A project, or "(no project)".
- Then a script from that project's `package.json` files (root and workspace packages, grouped by folder), or "Custom" with a typed command.
- A "(no project)" row is always Custom. It runs from the home folder, or from a folder picked for that row.

Running:

- Each workflow chooses how its rows start: **one by one** (the default) or **all at once**.
- One by one: the next row starts when the current one is ready. A dev server is ready when it is running and has printed its URL; a command that exits is ready when it exits with code 0. A row still running after 60 seconds without a URL (a watcher, or a server that prints none) counts as ready; one that is neither running nor done by then fails.
- A failing or timed-out row stops the run and points to its logs.
- Custom-command rows can tick "Open in a terminal window" for interactive tools like Claude Code: dcc opens Windows Terminal (or a cmd window) in the row's folder, marks the row "opened" and leaves the window alone. Stop all doesn't close it. macOS and Linux later.
- Every row runs as a dev server, so it shows in Dev Servers with a "Workflow: <name>" badge and its live logs. "(no project)" rows show there too, under their folder; their logs open at `/dev-servers/:id/logs`.
- A row whose script is already running is reused, not started twice.
- "Stop all" stops only what the run started, newest first.

Where it lives:

- A Workflows page in the main sidebar: list with a Run button each, an editor with "+ Add row", and the run's status per row.
- Rows are reordered with up/down buttons, no drag-and-drop.
- Runs are kept in memory only, no saved history.

Schema: `Workflow { id, name, mode }` and `WorkflowStep { workflowId, order, projectId?, workspacePath?, script?, command?, cwd? }`.

Later:

- A "keep going on failure" option.
- Docker steps (start or stop containers): skipped for now, the Docker module only reads status today.
- A Run button on the dashboard.

## 5. AI tools and skills

See which AI coding tools are installed, install the missing ones, and see every skill they can use, globally and per project.

Decisions:

- Tools in the first version: Claude Code, OpenCode and Codex. Antigravity added 2026-12-09. Gemini CLI and Copilot later.
- Detect a tool by finding its command (`claude`, `opencode`, `codex`, `agy`) and reading `<command> --version`.
- Tools that aren't installed get an Install button that opens a terminal window running the official command, plus a Copy button and a Refresh to detect again:
  - Claude Code: `irm https://claude.ai/install.ps1 | iex` on Windows, `curl -fsSL https://claude.ai/install.sh | bash` elsewhere.
  - OpenCode: `npm install -g @opencode/cli` on Windows (its docs list no Windows package manager), `curl -fsSL https://opencode.ai/v2/install | bash` elsewhere.
  - Codex: `npm install -g @openai/codex` on Windows, `curl -fsSL https://chatgpt.com/codex/install.sh | sh` elsewhere.
  - Antigravity CLI (`agy`): `irm https://antigravity.google/cli/install.ps1 | iex` on Windows, `curl -fsSL https://antigravity.google/cli/install.sh | bash` elsewhere.
- A skill is a folder with a `SKILL.md`; every tool uses the same format. Show each skill once, keyed by its real path after following links, with name and description from its front matter (`yaml` package, already installed).
- Each skill gets a badge for every tool that reads its folder (from each tool's docs):

  | Folder                                          | Claude Code | OpenCode | Codex | Antigravity    |
  | ----------------------------------------------- | ----------- | -------- | ----- | -------------- |
  | `~/.claude/skills`, `.claude/skills`            | yes         | yes      |       |                |
  | `~/.config/opencode/skills`, `.opencode/skills` |             | yes      |       |                |
  | `~/.agents/skills`                              |             | yes      | yes   |                |
  | `.agents/skills`                                |             | yes      | yes   | yes            |
  | `~/.gemini/config/skills`                       |             |          |       | yes (app, CLI) |

  Antigravity's older global folders (`~/.gemini/antigravity/skills` read only by the IDE, `~/.gemini/skills` and `~/.gemini/antigravity-cli/skills` read only by the CLI) aren't scanned. Antigravity keeps its history in protobuf and SQLite files, so its skill uses aren't counted.

- An **AI** page in the sidebar with two sections:
  - **Tools**: one card per tool with version and status, and Install / Copy for missing ones. The page checks again when you come back to the tab, with a Refresh button as backup.
  - **Skills**: one table of global skills with name, short description, tool badges, uses and an **Unused** badge. Search, plus filters for tool and "unused only".
- An **AI** tab on each project: its instruction files (`CLAUDE.md`, `AGENTS.md`, opening in the code viewer), its project skills, and usage counted only from sessions that ran in that project.
- Clicking a skill opens a side panel: folder, which tools see it, usage, and the `SKILL.md` text highlighted as Markdown with the code viewer's Shiki setup. Rendered Markdown later.
- Skipped while scanning: dot folders (`.trash`, Codex's `.system`). Claude Code's `synced` folder (skills synced from claude.ai) counts as global.
- Skills can be deleted: links are removed and the real folder moves to a `.trash` folder next to it, so it can be restored by hand. A real folder outside the skill folders is left alone; only its links go. Skills synced from claude.ai cannot be deleted here.
- A skill's folder opens in the file manager (Explorer, Finder or `xdg-open`).
- Skills sync between tools with links (junctions on Windows): a skill missing a tool gets a link in that tool's folder, `~/.agents/skills` for Codex and `~/.claude/skills` for Claude Code (OpenCode reads both). One skill from its panel, or all at once after a preview. A name already taken in the target folder is skipped and shown as a clash. claude.ai skills are not synced.
- Lists and usage refresh when the browser tab gets focus again, so skills added, edited or removed elsewhere show up on return.

Skill usage:

- Count how often each skill was used, and flag skills with no recorded use as **Unused**, from the history each tool keeps on disk:
  - Claude Code: session files in `~/.claude/projects/**/*.jsonl`. A use is a `Skill` tool call, or the user typing `/<skill-name>`. The same call can be written twice, so each call id counts once.
  - OpenCode: its SQLite database `~/.local/share/opencode/opencode.db`, read with Node's built-in `node:sqlite`, read-only. OpenCode 2 (Oct 20 here) copied all history into `session_message` / `session_v2` and writes only there: a skill call is a `content` item with `type: "tool"`, `name: "skill"`, skill in `state.metadata.name`. Older versions: `part` rows whose tool is `skill`. Read the new tables alone when they exist; reading both counts old calls twice.
  - Codex: session files listed in `threads.rollout_path` of `~/.codex/state_5.sqlite` (and `~/.codex/sessions`). A use is a `$<skill-name>` mention or a read of `<skill>/SKILL.md`. Untested: no Codex history on the dev machine yet, so check it against a real session file.
- Show "Used N times · last <date>", split by tool, and say how far back the history goes (Claude Code deletes sessions after 30 days by default).
- Counted when the AI page opens and kept in memory; later visits re-read only the history files that changed. Refresh forces a full count. Nothing is saved to dcc's database.
- Uses of skills that aren't on disk (built-in or deleted ones) are left out.
- Skills are matched by name; two skills with the same name can't be told apart.
- Only counts and dates leave the history files; dcc never stores or sends conversation content.

Later:

- Install, remove or link skills between tools.
- Gemini CLI, Copilot CLI and other tools.
- Claude Code plugin skills and nested project skills (`apps/web/.claude/skills`).

## 6. AI usage and plan

**Status:** Done, merged 2026-12-09. Open questions below are for later.

A "Usage" card on the AI page: tokens per tool, cost where the tool records it, and the Claude plan.

What each tool stores (checked on this machine, 2026-12-09):

| Tool        | Tokens                                                                                                   | Cost                    | Plan                                                                                                                  |
| ----------- | -------------------------------------------------------------------------------------------------------- | ----------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Claude Code | per message in session files: input, output, cache read, cache write                                     | not stored              | `~/.claude.json` `oauthAccount`: plan type (e.g. Pro), billing type, subscription start date. No end or renewal date. |
| OpenCode    | per session in its database                                                                              | per session, in dollars | none; shows the providers and models used                                                                             |
| Codex       | `tokens_used` and `model` per thread in `~/.codex/state_5.sqlite` (no threads here yet, untested)        | not stored              | none found: no `~/.codex/auth.json` here (login may live in the OS keyring)                                           |
| Antigravity | per generation in `conversations/<id>.db` (`gen_metadata`), but as binary protobuf with no public schema | not stored              | none found in its state files                                                                                         |

Decisions so far:

- Show tokens for every tool, and cost only where the tool records it, labelled as such. No estimated API cost for subscription users: they don't pay per token.
- Read plan labels only, never tokens or keys. Never call a provider's API with the user's login to fetch a renewal date.

Details found:

- Claude Code also records the model, thinking tokens, the 1h/5m cache split and web search/fetch counts per message, plus `organizationType` (e.g. `claude_pro`), `billingType` and `subscriptionCreatedAt` in `~/.claude.json`.
- OpenCode has totals per session as columns (`cost`, `tokens_*`) in `session_v2`, and per reply in `session_message` rows of type `assistant` or `compaction` (`tokens`, `cost`, `model.id`, `model.providerID`). Before OpenCode 2: `session` and `message` (`providerID`, `modelID`). Free models record cost 0.
- Antigravity: skip tokens until it documents a format or adds a usage command; `agy` has none today.

First version (2026-12-09):

- Usage sits inside each tool's card on the AI page (version, plan, usage, path in one card), with a Today / 7 / 30 days switch in the Tools header. A range is the last N calendar days including today, so Today starts at local midnight. Tabs were rejected: two small facts per tool aren't worth a click. `GET /ai/tools/usage?days=`.
- Headline is tokens in and out; cache read/write on a separate line (on this machine 98% of Claude Code's tokens are cache reads). Codex only has a total per thread, so it shows that.
- Claude Code repeats a reply's `usage` on every content-block line, so replies are counted once by message id + request id (otherwise ~2.4× too high).
- Sessions, top 5 models (tokens in and out), cost for OpenCode only, Claude plan label with its start date, and "history starts <date>" when the tool's history is shorter than the range.
- Claude files are cached by size and modified time like skill usage; OpenCode and Codex databases are queried each time (fast).

- A small bar chart of tokens in and out per day (hidden for Today). Hover shows the day; screen readers get the days as a list.
- Codex skill counting was checked against a real session: Codex lists every skill's SKILL.md in a developer message at session start, which is not counted. A real `$skill` use is still untested.

Open questions:

- Group by tool only, or by model too (OpenCode mixes providers)?
- Show plan rate-limit progress? Not stored locally, so no for now.

## 7. AI activity per project

**Status:** In progress. Token usage per project merged 2026-12-09: the project's AI tab has a Usage section, `GET /projects/:id/ai/tools/usage?days=`, counting sessions started inside the project folder (Claude Code `cwd`, OpenCode session `directory`, Codex thread `cwd`). Codex stores some folders as `\?C:...`; the folder check strips that prefix. Skill uses per project already existed.

How much each project uses AI: sessions and skill uses per project over the last 30 days, split by tool. Both Claude Code and OpenCode record the folder each session ran in, and the usage scan already reads them.

Open questions:

- A card on the AI page ranking projects by usage?

## 8. Skill health and cleanup

Warnings on the AI page for skills that are likely broken or forgotten, with a cleanup view:

- `SKILL.md` with no `description` (tools pick skills by their description).
- Duplicates: two skills with the same name in different folders, or the same skill copied instead of linked.
- Links that point to a folder that no longer exists.
- Unused skills, from the usage counts, with a "clean up" list to delete several at once (deleting moves to `.trash`).

## 9. Install skills

**Status:** Done, merged 2026-12-09. "Later" items below are not started.

Search the skills.sh registry (the one `npx skills` and the `find-skills` skill use) from the AI page or a project's AI tab, and install a skill with one click, globally or into that project.

Decisions:

- Search with the skills.sh API (`GET https://skills.sh/api/search?q=<query>`): name, source repo and install count. Each result links to its skills.sh page for details and the security audit.
- Install in the background with `npx skills add <source> -s <skill> -a claude-code -a codex -a antigravity -y --json` (plus `-g` for global) and show the result in dcc. No terminal window.
- That puts the skill in `.agents/skills` with links in `.claude/skills` and, for global installs, `~/.gemini/config/skills`, so all four tools see it (OpenCode reads both `.claude` and `.agents`). No sync step needed.
- Results with the same name (forks, translations) are grouped into one row with the most-installed repo, plus "also in N other repos".
- Results already installed (matched by name) show **Installed**, linking to the skill page, or **Link to <tools>** when some tools can't see it yet. The agent still refuses to install over a taken name.
- skills.sh keeps listing skills its repo has renamed or removed (e.g. `batch-grill-me` in `mattpocock/skills`). Results show right away; then each name's top GitHub repo is checked in the background (`git clone --depth=1 --filter=blob:none --no-checkout`, no file contents, no API rate limit), falling back to the next repo, and the row hides when no repo still has the skill. Rows show "Checking…" until then. Repo listings are cached for 10 minutes; a repo that can't be checked keeps its rows. Later: use a GitHub token from Git accounts for the faster REST trees API.
- The CLI runs the skills.sh security audit. Flagged skills still install, and dcc shows a warning with the audit link.
- A project install also writes `skills-lock.json` to the project root (the CLI's lock file, used by `npx skills install`).
- Source and skill name are checked against a strict pattern before the command runs.
- Clicking a skill opens its own page (`/ai/skills/:id`, `/projects/:id/ai/skills/:id`) instead of a side panel: details in a side column, `SKILL.md` without its front matter in the main one.

Later:

- Update installed skills (`npx skills update`), and mark which ones came from the registry.
- Show the skills.sh leaderboard when the search box is empty.

## 10. MCP servers

List the MCP servers each tool has set up, read from their config files (Claude Code, OpenCode, Codex), with which tools have each one. Read-only first; syncing servers between tools later, like skills.

Open questions:

- Check each tool's config file locations and formats in their docs before building.
- Hide secrets in server settings (env vars, headers) when showing them.

## 11. AI agent runs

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

## 12. Subagents

**Status:** Done, merged 2026-12-09: view, create, delete and add to another tool. Editing is an open question below.

View and create subagents for the installed AI tools, globally or per project. Suggested again on 2026-12-09: a view of existing subagents, not only a create form.

Formats (checked 2026-12-09; none exist on this machine yet):

| Tool        | Global                       | Project             | File                                                                                      |
| ----------- | ---------------------------- | ------------------- | ----------------------------------------------------------------------------------------- |
| Claude Code | `~/.claude/agents/`          | `.claude/agents/`   | `<name>.md`, front matter `name`, `description`, optional `tools`, `model`                |
| OpenCode    | `~/.config/opencode/agents/` | `.opencode/agents/` | `<name>.md`, name from the file name, `description`, `mode: subagent`; body is the prompt |
| Codex       | `~/.codex/agents/`           | `.codex/agents/`    | TOML with `name`, `description`, `developer_instructions`                                 |
| Antigravity | `~/.gemini/config/agents/`   | `.agents/agents/`   | `<name>.md` or `<name>/agent.md`, front matter `name`, `description`                      |

Plan:

- Can't share one file through links like skills: Codex uses TOML, and tool lists and model names differ per tool. dcc keeps one simple definition (name, description, instructions) and writes each ticked tool's own file.
- View: an Agents section next to Skills, one row per name with the tools that have it, and a page per agent like the skill page. Same name in several tools is grouped, like skills.
- Create: a form with name, description, instructions and the tools to write it for. Tool lists and models are left to each tool's defaults in the first version, since their names differ per tool.
- Validate names strictly (lowercase, digits, dashes), and never overwrite an existing file.

Built (2026-12-09):

- The AI area is three pages, globally and per project: **AI Overview** (`/ai`, tool cards with usage), **Skills** (`/ai/skills`) and **Subagents** (`/ai/agents`), as a sidebar group like Git. The Subagents page lists one row per name with tool logos, and each subagent has a page (`/ai/agents/:id`) with its instructions and each tool's file.
- **New subagent** sits in the page header, on the right of the title (like Add account on Git accounts).
- `GET|POST /ai/agents`, `GET|DELETE /ai/agents/:id`, and the same under `/projects/:id/ai/agents`.
- Create writes with `wx` so a file can never be overwritten.
- YAML front matter is written with the `yaml` package and Codex's TOML with `smol-toml`, so quotes, colons and `#` survive (checked with a round trip).
- Delete moves each file to a `.dcc-trash/agents` folder next to the agents folder, not inside it: Claude Code also loads agents from subfolders.
- Antigravity's `<name>/agent.md` form is read; dcc writes `<name>.md`.

Built-in agents (2026-12-09): the global Subagents page also lists each tool's own agents, read-only, under "Built into your tools". They live inside each program, so the list is hand-kept in `agents/built-in-agents.ts` from each tool's docs: Claude Code Explore, Plan, general-purpose; OpenCode general, explore; Codex default, worker, explorer; Antigravity research, browser, self. Check it when a tool updates. A custom agent with the same name overrides the built-in in that tool, so dcc allows it.

The create form starts with one AI tool (a dropdown); the rest of the form appears after. The model is a searchable combobox (shadcn `combobox`); empty means "same as the main agent" and no `model` key is written. A name is refused only if that tool already has it, so the same subagent can be added for another tool later. The subagent page has "Add to another tool", and each row in the list has the same action as a copy icon (shown only while some tool lacks the subagent): pick a tool that doesn't have it yet and a model; dcc copies the name (lowercased), description and instructions from the first file. `POST ai/agents/:agentId/copies` (and the project route). A name that isn't a valid file name (from a hand-written file) is refused instead of copied. Choices: Claude Code `fable`/`opus`/`sonnet`/`haiku`; Antigravity tiers `pro`/`flash`/`flash_lite` (exact model IDs aren't supported yet, antigravity-cli issue #2048); OpenCode from `opencode models` (cached 10 minutes); Codex from `~/.codex/models_cache.json`, models marked `list`. `GET /ai/agent-models`. Reasoning effort (Claude `effort`, Codex `model_reasoning_effort`) is not offered yet.

- 2026-12-09: each built-in row has a **Docs** link to that agent's section in its tool's docs (Claude Code per agent, e.g. `#plan`; the others to their built-ins section). Their instructions aren't shown: only OpenCode exposes them (`opencode debug agents`), and the user chose the docs link instead.

Open questions:

- Edit existing agents from dcc? Only create and delete for now.
- Offer "write it with AI" from a short description once AI agent runs (#11) exist?

## 13. Memory and global rules

**Status:** In review: built 2026-12-09, sent as MRs `pr-chain/01-ai-memory-api` and `pr-chain/03-ai-memory-workflows-web`. "Not done" items below are for later.

Suggested 2026-12-09. Two parts: the memory Claude Code writes about each project, and the global rules each tool reads.

Where each tool reads global rules (checked in the docs 2026-12-09):

| Tool        | Global file                                                                               | Notes                                                                                         |
| ----------- | ----------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Claude Code | `~/.claude/CLAUDE.md` (also `~/.claude/rules/`)                                           | Reads `AGENTS.md` only when no `CLAUDE.md` exists                                             |
| OpenCode    | `~/.config/opencode/AGENTS.md`                                                            | Without it, reads `~/.claude/CLAUDE.md`                                                       |
| Codex       | `~/.codex/AGENTS.override.md`, else `AGENTS.md` (`$CODEX_HOME`)                           | Default cap 32 KiB (`project_doc_max_bytes`)                                                  |
| Antigravity | `~/.gemini/GEMINI.md`, `~/.gemini/AGENTS.md`, `~/.gemini/config/GEMINI.md` or `AGENTS.md` | 24,000 bytes per file; modular rules in `~/.gemini/config/rules/` need `trigger` front matter |

Built:

- **Global rules** on the AI Overview: each tool's file and whether it has your rules (own file, copy, out-of-date copy, reads Claude's file, or none). **Copy Claude Code's rules** writes a copy with a marker comment as its first line; **Update copy** refreshes it when `CLAUDE.md` changes. A file without the marker is the user's own and is never replaced. New copies go to `~/.codex/AGENTS.md` and `~/.gemini/GEMINI.md`. `GET /ai/instructions`, `POST /ai/instructions/copies`.
- **Memory** on a project's AI Overview: Claude Code's auto memory from `~/.claude/projects/<path with non-alphanumerics as ->/memory/`, one row per fact with its type, description and text. The folder path opens in the file manager (`POST /projects/:id/ai/memory/open-folder`). Edit (the whole file) and remove (moves to `.dcc-trash/memory` beside the folder and drops its line from `MEMORY.md`). Warnings when `MEMORY.md` is over 200 lines or 25 KB (Claude only loads that much), points to missing files, or a fact isn't in it. `GET|PUT|DELETE /projects/:id/ai/memory[/:fileName]`.

Not done:

- `@imports` in `CLAUDE.md` are copied as plain text; other tools don't resolve them.
- Memory folders whose project no longer exists (e.g. `C:WindowsSystem32`): the folder name can't be turned back into a path reliably.
- `autoMemoryDirectory` and `CLAUDE_CODE_PROJECT_DIR_NAME` overrides aren't read.

## 14. AI workflows

**Status:** In review: built 2026-12-09, sent as MRs `pr-chain/01-ai-memory-api` and `pr-chain/03-ai-memory-workflows-web`. Claude Code, OpenCode and Codex; Antigravity on hold.

Suggested by a colleague 2026-12-09: a fixed order of steps, each handed to a subagent, run with one command (e.g. plan → build → review → test).

Built:

- An **AI workflows** page under AI (`/ai/workflows`, and per project), with **New workflow** in the header. Pick the tool first; the step pickers then list only that tool's subagents. 1–10 steps, each with a task, movable up and down.
- One row per tool, with the tool's logo and run command. **Add to another tool** copies name, description and tasks and asks for a subagent per step, since names differ (Explore / explore / explorer).
- Delete moves the file to a `.dcc-trash/workflows` folder next to the tool's folder.
- Steps are read back from the numbered list in the file's body, so dcc needs no extra fields in each tool's header. Workflow files are hidden from the Skills page.
- `GET|POST /ai/workflows`, `POST /ai/workflows/:name/copies`, `DELETE /ai/workflows/:name?tool=`, and the same under `/projects/:id`.

Per tool, checked against the docs and tested live 2026-12-09 (each ran its steps in order with the named subagents):

| Tool        | File                                                                  | Run with                                                                                     |
| ----------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Claude Code | `~/.claude/skills/<name>/SKILL.md` (`disable-model-invocation: true`) | `/name <request>`                                                                            |
| OpenCode    | `~/.config/opencode/commands/<name>.md` or `.opencode/commands/`      | `/name <request>` (headless `opencode run` doesn't expand commands)                          |
| Codex       | `~/.agents/skills/<name>/SKILL.md` or `.agents/skills/`               | `$name <request>` (no "manual only" flag, so the description says to use it only when asked) |

Later:

- Antigravity: headless test started step 1 and ended without waiting; its docs say ordered runs need a `/run-workflow` Python script. Needs one test in its normal window first.
- In a project, Codex and Antigravity share `.agents/skills/`, so a name can't differ between them there.
- Edit an existing workflow (today: delete and create again).
- dcc runs a workflow itself and shows each step live; needs AI agent runs (#11).

## Done

- Dashboard stats, code viewer and bookmarks: merged 2026-12-08.
- Workflows: merged 2026-12-08.
- AI tools and skills: merged 2026-12-08.
- AI usage and plan, install skills and subagents, with the AI area split into Overview, Skills and Subagents pages: merged 2026-12-09.

## Dropped

- Dev server preview (an iframe of the running dev server beside its logs): dropped 2026-12-08.
