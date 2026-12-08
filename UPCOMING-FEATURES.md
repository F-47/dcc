# Upcoming features

Planned features, worked on one at a time in the order below. Move a feature to **Done** with its date once it merges, and delete it when the next one starts.

## Status

| #   | Feature              | Status  |
| --- | -------------------- | ------- |
| 1   | Dashboard stats      | Done |
| 2   | Code viewer          | Done |
| 3   | Bookmarks            | Done |
| 4   | Workflows            | In review |
| 5   | AI with local agents | Planned |
| 6   | Project skills       | Idea    |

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

## 5. AI with local agents

Use the AI agent CLI the user already has installed (Claude Code, Codex, Gemini CLI, …) from inside dcc, with their own login and subscription. dcc stores no API keys.

Decisions:

- Detect installed agents the way `editors/installed-editors.ts` detects editors: a known list plus `findExecutable`.
- Run them headless from the agent in the project's folder, and stream the output over Socket.IO:
  - Claude Code: `claude -p "<prompt>" --output-format stream-json`
  - Codex: `codex exec "<prompt>"`
  - Gemini CLI: `gemini -p "<prompt>"`
- One adapter per CLI turns its output into a shared event shape (text, tool call, done, error) in `@dcc/shared`.

Places to use it:

- A chat panel scoped to the current project.
- Commit message from the staged diff.
- "Explain this error" on dev server logs and failed workflow steps.
- "Explain this file" in the code viewer.

Open questions:

- Permissions: start read-only (Claude Code `--permission-mode plan`, Codex `--sandbox read-only`), and decide later whether agents may edit files.
- Keep the conversation between messages (`claude --resume`, `codex exec resume`) or start fresh each time?
- Check each CLI's current flags before building; they change often.

## 6. Project skills

List the AI agent skills that apply to a project, so you can see what an agent working in it knows how to do.

Ideas:

- Read project skills from `<project>/.claude/skills/*/SKILL.md` (and `.agents/skills` or similar for other agents), plus the user's global ones from `~/.claude/skills`, labelled "Project" or "Global".
- Show each skill's name and `description:` from its front matter; clicking one opens its `SKILL.md` in the code viewer.
- Also list the project's agent instruction files (`CLAUDE.md`, `AGENTS.md`) at the top.
- Pairs with #5: start an agent with a chosen skill from the list.

Open questions:

- A tab of its own, or a section on the project overview?
- Show which skills are global but overridden by a project skill of the same name?

## Done

- Dashboard stats, code viewer and bookmarks: merged 2026-12-08.

## Dropped

- Dev server preview (an iframe of the running dev server beside its logs): dropped 2026-12-08.
