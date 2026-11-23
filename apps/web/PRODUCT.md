# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Individual developers working on their own machine. dcc is aimed at a single developer running local development projects who currently juggles project folders, terminals, Git tools, and browser tabs. There is no team, multi-user, or hosted scenario in scope.

## Product Purpose

Developer Command Center (dcc) is a local-first dashboard that centralizes common development operations for registered local projects: inspecting projects, checking Git status and history, managing todos, and (next) controlling development processes with live streamed logs. Success means the developer stays in one interface instead of context-switching between tools.

## Positioning

A single local dashboard for the developer's own machine: the web UI pairs with a dcc Agent (NestJS backend) running locally via a 6-digit pairing code, and all machine access (Git, processes, filesystem) goes through a controlled, validated backend — no arbitrary shell execution from the frontend. A neighboring tool could not truthfully copy the pairing + local-agent security model combined with per-project Git/process/todo views in one place.

## Operating Context

- The web app runs in a desktop browser; the dcc Agent runs locally on the same machine (Vite dev server proxies API/WebSocket to the agent; production-style builds may be served by the agent on one loopback port).
- Pairing flow: user starts the agent, reads a 6-digit pairing code from its terminal output (expires after 5 minutes), and pairs the browser at `/pair`.
- Source code lives in GitLab; GitLab is also the work tracker (no external tool). Repository platform for MVP: GitLab only.
- Key surfaces: Dashboard (`/`), Projects (`/projects`), per-project Project view, Git status (`/projects/:id/git`), Git history (`/projects/:id/git/history`), Todos (`/projects/:id/todos`), Pair page (`/pair`, public), Agent connection state page.

## Capabilities and Constraints

- Register local project directories (without copying files), list/update/remove them, and see repository status.
- Git: detect repo, show branch, working-tree status, changed-file counts, recent commits, and friendly error reporting.
- Todos per project.
- Process management — start/stop approved dev processes, lifecycle states (starting, running, stopped, failed), exit codes, live stdout/stderr via WebSockets, unexpected-exit detection, duplicate-start prevention — is the next feature in scope for the UI (not yet implemented in routes). Until it ships, the dashboard deliberately shows no process/terminal placeholders: the former "New terminal" and "Workspace settings" quick-action cards and the em-dash Overview stat cards were removed because they promised data the agent cannot provide. They return as working UI when the underlying capability exists.
- Backend health/readiness endpoint including database connectivity.
- MVP non-goals: remote servers, cloud deployment, Docker, CI pipelines, team collaboration, hosted accounts, arbitrary command execution.
- Stack (existing): React 19 + Vite + TypeScript, Tailwind CSS 4, shadcn/Base UI, TanStack Query, react-hook-form; NestJS agent with Prisma (SQLite adapter currently, PostgreSQL planned); shared `@dcc/shared` types package.

## Brand Commitments

- The name "dcc" (Developer Command Center) is settled.
- The current "D" monogram is a simple placeholder logo, not a binding mark; visual identity is otherwise open.

## Evidence on Hand

- README.md and plan.md (architecture draft v0.4) at the repo root describe the product, MVP scope, and non-goals.
- Working UI exists for dashboard, projects, git, git-history, todos, and the pairing flow (apps/web/src/pages and apps/web/src/features). No testimonials, case studies, press, or marketing assets exist; none may be fabricated.

## Product Principles

1. One place, not another place — the dashboard replaces tool-switching, so surfaces must show everything needed at a glance without drilling.
2. Local-first trust — the agent only does what was approved; the UI must communicate exactly what the machine is doing.
3. Real-time is the point — process state and logs are live data; the UI reflects current truth, not stale snapshots.
4. Calm operator surface — this is a tool used for hours; scanability and predictability outrank expression.

## Accessibility & Inclusion

- Binding: WCAG AA contrast and full keyboard operability across the app.
