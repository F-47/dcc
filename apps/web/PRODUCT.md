# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Individual developers working on their own machine. DevEye is aimed at a single developer running local development projects who currently juggles project folders, terminals, Git tools, and browser tabs. There is no team, multi-user, or hosted scenario in scope.

## Product Purpose

DevEye is a local-first dashboard that centralizes common development operations for registered local projects: inspecting projects, checking Git status and history, managing todos, running dev servers, workflows and terminals with live output, and managing AI coding tools. Success means the developer stays in one interface instead of context-switching between tools.

## Positioning

A single local dashboard for the developer's own machine: the web UI pairs with a DevEye Agent (NestJS backend) running locally via a 6-digit pairing code, and all machine access (Git, processes, filesystem) goes through a controlled, validated backend. A neighboring tool could not truthfully copy the pairing + local-agent security model combined with per-project Git/process/todo views in one place.

## Operating Context

- The web app runs in a desktop browser; the DevEye Agent runs locally on the same machine (in development Vite proxies API/WebSocket to the agent; the built app is served by the agent on one loopback port).
- Sign-in: the built app opens the browser already signed in through a one-time link. In development, or if that fails, the user reads a 6-digit pairing code from its terminal output (expires after 5 minutes), and pairs the browser at `/pair`.
- Source code lives in GitLab; GitLab is also the work tracker (no external tool). Repository platform for MVP: GitLab only.
- Key surfaces: Dashboard (`/`), Projects (`/projects`), Stats, Dev servers, Workflows, AI (`/ai`) and Git accounts; per project: Overview, Summary, Git, Code, AI, Todos, Environment, Tests and Dev servers; plus the Pair page (`/pair`, public).

## Capabilities and Constraints

- Register local project directories (without copying files), list/update/remove them, and see repository status.
- Git: detect repo, show branch, working-tree status, changed-file counts, recent commits, and friendly error reporting.
- Todos per project.
- Dev servers, workflows and terminals: start and stop package scripts or the user's own commands, with lifecycle states, exit codes, live output over WebSockets and alerts from AI tools. Dev servers live in the agent's memory; terminals run in a separate process and survive an agent restart.
- AI tools: skills, subagents, workflows, memory, MCP servers, permissions, token usage and project summaries.
- Docker: Compose services, their status and port conflicts, read-only.
- Backend health endpoint reporting uptime.
- Non-goals: remote servers, cloud deployment, starting or stopping Docker containers, CI pipelines, team collaboration, hosted accounts.
- Stack (existing): React 19 + Vite + TypeScript, Tailwind CSS 4, shadcn/Base UI, TanStack Query, react-hook-form; NestJS agent with Prisma on SQLite; shared `@deveye/shared` types package.

## Brand Commitments

- The name "DevEye" is settled (it was "dcc", Developer Command Center, until 2026-12-30).
- The current "D" monogram is a simple placeholder logo, not a binding mark; visual identity is otherwise open.

## Evidence on Hand

- README.md and plan.md (architecture draft v0.4) at the repo root describe the product, MVP scope, and non-goals.
- Working UI exists for every surface listed above (apps/web/src/pages and apps/web/src/features). No testimonials, case studies, press, or marketing assets exist; none may be fabricated.

## Product Principles

1. One place, not another place — the dashboard replaces tool-switching, so surfaces must show everything needed at a glance without drilling.
2. Local-first trust — the agent only does what was approved; the UI must communicate exactly what the machine is doing.
3. Real-time is the point — process state and logs are live data; the UI reflects current truth, not stale snapshots.
4. Calm operator surface — this is a tool used for hours; scanability and predictability outrank expression.

## Accessibility & Inclusion

- Binding: WCAG AA contrast and full keyboard operability across the app.
