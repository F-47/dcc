# Developer Command Center (DDC)

A local-first dashboard that helps developers manage their development projects and common development operations from one interface. Instead of switching between project folders, terminals, Git tools, and browser tabs, DDC lets you inspect projects, check Git status, control development processes, and monitor live logs from a single dashboard.

**Status:** Planning - see [plan.md](plan.md) for the architecture draft and open decisions.

## Features (MVP)

### Dashboard

- Summary of registered projects.
- Running and stopped process counts.
- Recent activity and process errors.
- Quick access to project details.

### Projects

- Register existing local project directories without copying files.
- List registered projects with name, directory, and repository status.
- Update project metadata.
- Remove a project from the dashboard without deleting its files.

### Git overview

- Detect whether a project is a Git repository.
- Show the current branch, working-tree status, and changed-file counts.
- Show recent commits.
- Report Git errors in a user-friendly format.

### Processes and logs

- Start and stop approved development processes for a project.
- Track process lifecycle state (starting, running, stopped, failed) and exit codes.
- Stream standard output and error output live via WebSockets.
- Detect unexpected process exits and prevent duplicate process starts.

### Health

- Backend health and readiness endpoint, including database connectivity.

## Non-goals (MVP)

The MVP does not include remote server management, cloud deployment, Docker container management, team multi-user collaboration, hosted accounts, or CI pipeline management. These may come in later phases.

## Planned technology stack

- **Frontend:** React, Vite, TypeScript, Tailwind CSS, shadcn/ui, TanStack Query, axios
- **Backend:** NestJS, REST + WebSockets, Prisma, PostgreSQL
- **Tooling:** pnpm, GitLab CI/CD

## Documentation

- [plan.md](plan.md) - full architecture design draft, decisions, and implementation phases.
