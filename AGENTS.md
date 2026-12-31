# DevEye — Developer Command Center

Local-first dashboard for managing dev projects: Git status, dev servers with live logs, Docker, Git accounts, todos.

## Layout

pnpm monorepo:

- `apps/web`: React 19, Vite, TypeScript, Tailwind 4, shadcn/ui (Base UI), TanStack Query, axios, react-hook-form, react-router.
- `apps/agent`: NestJS REST + Socket.IO, Prisma on SQLite (better-sqlite3), zod.
- `apps/desktop`: Tauri app that runs the agent and shows the web app. `agent-files.ts` bundles each agent process into one file, so it starts fast, and `bundle-agent.ts` adds Node and the native modules. A new process or worker file must be added to `ENTRY_FILES`.
- `apps/npm`: the `@f47/deveye` npm package, which starts the agent and opens the web app in the browser. It uses the same `agent-files.ts` and carries its native modules, because npm blocks install scripts.
- `apps/site`: the public website. Astro, React, TypeScript and Tailwind 4. It builds to plain files; `components/magicui/` holds copied Magic UI components.
- `packages/shared` (`@deveye/shared`): zod schemas and types used by both apps. The agent imports its built `dist`, so run `pnpm build:shared` after changing it.

## Commands

| Task             | Command                                                       |
| ---------------- | ------------------------------------------------------------- |
| Run web / agent  | `pnpm dev:web` / `pnpm dev:agent`                             |
| Run / build site | `pnpm dev:site` / `pnpm build:site`                           |
| Type-check web   | `pnpm -C apps/web exec tsc -b`                                |
| Lint web / agent | `pnpm lint:web` (oxlint) / `pnpm -C apps/agent lint` (eslint) |
| Web tests        | `pnpm -C apps/web test` (Vitest + Testing Library, jsdom)     |
| Agent tests      | `pnpm -C apps/agent test`                                     |
| Format           | `pnpm format`                                                 |

Slow suites: `apps/agent/src/project-git-account` specs take about 2.5 minutes and browser runs take minutes. Run them once per finished feature, in the background, not after every change.

## Folder structure

Grouped by feature in flat folders.

- One feature = one folder. When it grows past about 10 files, split it into subfolders by sub-topic (e.g. `features/ai/subagents/`, `skills/`, `tools/`), so each folder holds only related files.
- Name a file by its job: `port.ts`, `dev-server.logs.ts`, `folder-picker.errors.ts`. No `.utils.ts`, no barrel `index.ts`, no single-file folders.
- Used by one feature: stays in it. Used by several: `common/` (agent), `components/` or `utils/` (web).
- Prefer one component or one function over wrappers and near-duplicate helpers.

Web (`apps/web/src`):

- `pages/` holds every page, no suffix in the file name: `pages/git/git-changes.tsx` exports `GitChangesPage`. An area with 3+ pages gets its own folder (`pages/ai/`, `pages/git/`, `pages/dev-servers/`); its main page is `overview.tsx`. Single pages stay at the top.
- `features/<feature>/` holds that feature's components and helpers; pages import them through `@/features/...`.
- `components/` is app-wide only: `layouts/` (layouts and the pieces only they use), `states/` (loading, empty and error states), shadcn in `ui/`. `hooks/` and `providers/` stay flat.
- `services/`: related files share a folder (`api/` for the axios client, socket and token, `ai/`, `git/`, `dev-servers/`, `projects/`); a service with a single file stays at the top.
- Imports: relative for `./` and one `../`; anything further uses the `@/` alias.
- Components: `function X()` + `type Props` (only when it takes props) + trailing `export default X;`. Other types use a `T` prefix (`TNavItem`).

Agent (`apps/agent/src`): one Nest module per feature folder. `common/` holds shared decorators, filters, interceptors, pipes and `local-host/`.

## Git

- Conventional commits with scopes `api` and/or `web`: `feat(api,web): …`, `fix(web): …`.
- Work goes to `main` through GitHub PRs. Daily work is split into chained `pr-chain/NN-slug` branches with the pr-chain skill, only when asked, at the end of the day. Run all checks once before that.
- GitHub Actions run the `web`, `agent` and `browser` jobs on every PR, and the `rust` job when `apps/desktop/src-tauri` changes.
- Keep each PR small enough to review in one sitting: about 200–400 changed lines, never over 500. One feature per PR, sliced by feature (its api, shared and web code together), not by layer. Moves and renames go in their own PR.

## Changelog

`CHANGELOG.md` lists what users notice in each release. Add a line under "Unreleased" with each feature or fix, and give that section its version and date before tagging.

## Known issues

`KNOWN-ISSUES.md` lists problems noticed but skipped or left for later. Add to it whenever something is found and not fixed, and remove the entry once it is.

## Browser support

The web app runs locally in current Chrome, Edge or Firefox. Baseline "newly available" features are fine without fallbacks; add a fallback only when it's small and needs no new dependency.
