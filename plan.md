# Developer Command Center — Architecture Plan

## Architecture Design Draft

**Status:** Original MVP plan, kept for its reasoning. The [README](README.md) describes the current app.  
**Version:** 0.4  
**Scope:** MVP with room to grow  
**Target users:** Individual developers  
**Initial environment:** Local machine  
**Repository platform:** GitHub  
**Work tracking:** GitHub only; feature descriptions live in the README

---

## What Changed Since This Plan

The sections below describe the plan, not always the result. Where they differ, this table is right.

| Topic             | Planned                          | Built                                                                                    |
| ----------------- | -------------------------------- | ---------------------------------------------------------------------------------------- |
| Database          | PostgreSQL                       | SQLite through Prisma, so no database server is needed                                   |
| Docker            | Out of scope                     | Shows Compose services, status and port conflicts; doesn't manage containers             |
| Running commands  | Approved process types only      | Users can also run their own commands in dev servers, workflows and terminals            |
| Access protection | To be decided                    | Pairing code and session token, plus host and origin checks                              |
| Process history   | `ProcessSession` table           | Kept in memory while the agent runs                                                      |
| API prefix        | `/api/v1`                        | `/api`, with different routes from section 8.1; section 8.1.1 lists the Git account ones |
| WebSocket events  | `process.*`                      | Log events for dev servers, and events for terminals and alerts                          |
| Health check      | Includes the database            | Reports uptime only                                                                      |
| Backend folders   | `modules/` and `infrastructure/` | One folder per feature in `apps/agent/src`                                               |
| Added later       | Not planned                      | Git accounts per project, workflows, terminals, AI tools, code viewer, bookmarks, stats  |

---

## 1. Project Overview

### 1.1 Purpose

DevEye is a centralized dashboard that helps developers manage their development projects and common development operations from one interface.

Instead of switching between project folders, terminals, Git tools, and browser tabs, developers can use a single dashboard to inspect their projects, check Git status, control development processes, and monitor logs.

The initial version will focus on local development projects. The architecture should allow future integration with remote servers, hosted repositories, and deployment platforms.

### 1.2 Core Objectives

- Centralize project information and common development operations.
- Provide visibility into Git repository status.
- Start, stop, and monitor development processes.
- Display live process logs and errors.
- Establish a modular architecture that supports future integrations.
- Execute local operations through a controlled and secure backend.

### 1.3 Non-Goals for the MVP

The following capabilities are outside the initial scope:

- Team collaboration and multi-user permissions.
- Remote server management.
- Cloud deployment management.
- Docker container management.
- Automated deployment pipelines.
- Three.js or other advanced visualizations.
- Arbitrary shell command execution from the frontend.
- Hosted user accounts and subscription management.

These features may be introduced in later phases after the core workflows are stable.

---

## 2. Architectural Principles

The architecture will follow these principles:

1. **Local-first:** The first version operates on the developer's own computer.
2. **Separation of concerns:** The UI, business logic, data persistence, and machine operations remain separate.
3. **Modularity:** Each major feature is implemented as an independent module.
4. **Security by design:** Local machine operations are restricted and validated.
5. **API-driven communication:** The frontend communicates with the backend through defined APIs.
6. **Real-time updates:** WebSockets are used for live logs and process status updates.
7. **Future extensibility:** Remote agents and external integrations can be added without redesigning the core application.
8. **Single source of truth:** GitHub stores source code, and the repository README tracks feature descriptions. No external work-tracking tool is used.

---

## 3. High-Level Architecture

The MVP will contain three primary layers:

- **Presentation layer:** React web dashboard.
- **Application layer:** NestJS backend responsible for APIs and business logic.
- **Execution and persistence layer:** Local machine operations and PostgreSQL.

### 3.1 Architecture Diagram

```mermaid
flowchart TB
    U[Developer]
    FE[React + Vite Dashboard]

    subgraph LOCAL["Developer Machine"]
        API[NestJS Application]
        WS[WebSocket Gateway]
        PM[Process Manager]
        GIT[Git CLI Adapter]
        DB[(PostgreSQL)]
        FS[Local Project Directories]
    end

    U --> FE
    FE -->|REST API| API
    FE <-->|WebSockets| WS

    API --> PM
    API --> GIT
    API --> DB
    PM --> FS
    GIT --> FS
    PM --> WS
```

In the MVP, the NestJS backend runs locally and performs approved operations on registered project directories.

The frontend does not execute operating-system commands directly. All machine access goes through the backend.

The WebSocket gateway shown as a separate node in the diagram runs in-process within the NestJS application rather than as an independent service.

**MVP serving model:** During development, the frontend runs on the Vite dev server and proxies API and WebSocket traffic to the backend port. For a production-style local build, the NestJS agent can serve the built frontend as static assets from the same loopback port, so no separate web server is required in the MVP. This will be finalized during Phase 1.

### 3.2 Execution Approach

For the MVP, the NestJS backend handles local machine operations directly; no separate agent process. Machine-facing logic stays behind dedicated adapters (process manager, Git CLI) rather than in controllers and services, so if remote or hosted environments ever arrive, an agent abstraction can be extracted without redesigning the core application.

### 3.3 Future Architecture

When remote project support or hosted access is introduced, the architecture can evolve into a central control plane connected to local or remote agents.

```mermaid
flowchart TB
    U[Developer]
    FE[Web Dashboard]
    API[Hosted NestJS API]
    DB[(PostgreSQL)]

    subgraph MACHINES["Connected Environments"]
        A1[Local Agent]
        A2[Remote Agent]
        P1[Local Projects]
        P2[Remote Projects]
    end

    U --> FE
    FE --> API
    API --> DB
    API <-->|Authenticated Connection| A1
    API <-->|Authenticated Connection| A2
    A1 --> P1
    A2 --> P2
```

This is a future-state diagram, not part of the initial implementation.

A hosted backend cannot directly access files or start processes on a developer's computer. Each connected machine must run an agent or use another explicitly authorized remote execution mechanism.

---

## 4. Technology Stack

| Layer                        | Proposed technology                                   | Responsibility                              |
| ---------------------------- | ----------------------------------------------------- | ------------------------------------------- |
| Frontend                     | React                                                 | User interface                              |
| Build tooling                | Vite                                                  | Development server and production builds    |
| Language                     | TypeScript                                            | Type safety                                 |
| Routing                      | React Router                                          | Dashboard navigation                        |
| Styling                      | Tailwind CSS                                          | Styling and layout                          |
| UI components                | shadcn/ui                                             | Reusable interface components               |
| HTTP client                  | axios                                                 | Backend API requests                        |
| Server-state management      | TanStack Query                                        | API requests, caching, and invalidation     |
| Backend                      | NestJS                                                | Application logic and API                   |
| API                          | REST                                                  | Standard application operations             |
| Real-time communication      | WebSockets                                            | Live logs and process updates               |
| Database                     | PostgreSQL (SQLite was used instead)                  | Persistent application data                 |
| ORM                          | Prisma                                                | Database access and schema migrations       |
| Version control integration  | Git CLI                                               | Local repository inspection                 |
| Process management           | Node.js child processes                               | Start, stop, and monitor approved processes |
| Unit and integration testing | Jest or the team's preferred NestJS-compatible runner | Backend tests                               |
| Frontend testing             | Vitest                                                | Frontend unit tests                         |
| End-to-end testing           | Playwright                                            | Critical user workflows                     |
| Package manager              | pnpm                                                  | Dependency and workspace management         |
| CI/CD                        | GitHub Actions                                        | Automated checks and build validation       |

**Database note:** For the local MVP, PostgreSQL requires a local instance, best managed through Docker; Docker Compose can keep onboarding simple. A possible future microservice split may revisit storage options, but that's out of MVP scope.

---

## 5. Frontend Architecture

The frontend will be a React application responsible for displaying project information and collecting user interactions.

### 5.1 Main Screens

**Dashboard**

- Summary of registered projects.
- Running and stopped process counts.
- Recent activity and process errors.
- Quick access to project details.

**Projects**

- List registered projects.
- Display project name, directory, and repository status.
- Register an existing project directory.
- Open project details.
- Remove a project from the dashboard without deleting its files.

**Project Details**

- Project metadata.
- Git repository status.
- Current branch and changed-file counts.
- Recent commits.
- Available process controls.
- Live logs for running processes.

**Processes and Logs**

- View active and stopped processes.
- Start and stop supported development processes.
- Display standard output and error output.
- Show process exit codes and failures.

### 5.2 Suggested Frontend Structure

```text
apps/web/src/
├── main.tsx             # entry: providers + router
├── router.tsx           # route definitions
├── providers/           # global providers (TanStack Query, etc.)
├── components/          # shared components
├── pages/               # screens (dashboard, projects, project details, ...)
├── hooks/               # reusable hooks
├── services/            # API + websocket clients, developer-owned layout
└── lib/                 # small utilities
```

components/, pages/, and hooks/ stay flat at the src level. Global providers have their own folder. The contents of `services/` and `lib/` follow the developer's own structure; the backend is reached under `api/v1` (proxied by Vite in dev).

---

## 6. Backend Architecture

The backend will use NestJS with a modular structure.

Each module will own a specific domain and expose services through defined interfaces.

### 6.1 Backend Modules

**ProjectsModule**

Responsibilities:

- Register existing project directories.
- List and retrieve registered projects.
- Update project metadata.
- Remove project registrations.
- Validate project paths.

**GitModule**

Responsibilities:

- Detect Git repositories.
- Retrieve current branch information.
- Inspect changed-file counts and working-tree status.
- Retrieve recent commits.
- Handle Git command execution through a dedicated adapter.

**ProcessesModule**

Responsibilities:

- Start approved development processes.
- Stop processes started and managed by the application.
- Track process identifiers and lifecycle state.
- Detect unexpected process exits.
- Prevent duplicate process starts.

**LogsModule**

Responsibilities:

- Capture standard output and standard error.
- Stream log events to connected frontend clients.
- Report process exit codes.
- Manage log subscriptions and disconnections.

**DatabaseModule**

Responsibilities:

- Configure Prisma and PostgreSQL.
- Provide database access.
- Apply schema migrations.
- Handle persistence errors.

**HealthModule**

Responsibilities:

- Expose a health endpoint.
- Report application readiness.
- Verify required local services, including database connectivity.

### 6.2 Suggested Backend Structure

```text
apps/agent/src/
├── main.ts
├── app.module.ts
├── common/
│   ├── filters/
│   ├── guards/
│   ├── pipes/
│   └── security/
├── modules/
│   ├── projects/
│   ├── git/
│   ├── processes/
│   ├── logs/
│   └── health/
├── infrastructure/
│   ├── database/
│   ├── git/
│   └── process-manager/
└── config/
```

The `agent` directory name describes the local execution role. NestJS provides the application framework; it does not itself grant unrestricted access to the operating system.

The backend should expose domain-level operations rather than a general endpoint that accepts arbitrary commands.

---

## 7. Database Design

PostgreSQL will store application metadata and configuration. It will not store project source code or duplicate Git history.

### 7.1 Initial Entities

**Project**

| Field     | Purpose                    |
| --------- | -------------------------- |
| id        | Unique identifier          |
| name      | Display name               |
| path      | Registered local directory |
| createdAt | Registration timestamp     |
| updatedAt | Last metadata update       |

**GitAccount**

| Field      | Purpose                                |
| ---------- | -------------------------------------- |
| id         | Unique identifier                      |
| host       | Site of the login, such as github.com  |
| username   | Username on that site, unique per host |
| name       | Commit name, if set                    |
| email      | Commit email, if set                   |
| isManual   | Added by the user, not detected        |
| sshKeyPath | Path of its SSH key, if any            |
| createdAt  | Creation timestamp                     |
| updatedAt  | Last update                            |

A project refers to its selected account through `gitAccountId`. No passwords or tokens are stored.

**ProcessSession**

| Field       | Purpose                               |
| ----------- | ------------------------------------- |
| id          | Unique identifier                     |
| projectId   | Associated project                    |
| processType | Supported process type                |
| status      | Starting, running, stopped, or failed |
| startedAt   | Process start time                    |
| stoppedAt   | Process stop time, if applicable      |
| exitCode    | Exit status, if available             |

Process identifiers and operating-system details may also be recorded where necessary. They must be treated as runtime metadata, not as durable proof that a process is still running after a restart.

### 7.2 Persistence Boundaries

- Project registrations and metadata are persisted.
- Process history may be persisted for troubleshooting.
- Live process output is streamed rather than stored indefinitely.
- Git status is retrieved from the repository when requested.
- Git commit history remains in Git itself.
- Secrets and authentication tokens must not be stored in plain text.

### 7.3 Future Data Models

Future versions may introduce:

- Users and authentication identities.
- Connected machines and agents.
- Remote environments.
- External repository connections.
- Deployment records.
- Audit events and access permissions.

These entities should be added when the associated functionality is implemented, rather than creating unused tables in the MVP.

---

## 8. API Design

The backend will expose a versioned REST API under `/api/v1`.

### 8.1 Proposed Endpoints

| Method | Endpoint                           | Purpose                     |
| ------ | ---------------------------------- | --------------------------- |
| GET    | `/api/v1/health`                   | Check backend health        |
| GET    | `/api/v1/projects`                 | List registered projects    |
| POST   | `/api/v1/projects`                 | Register a project          |
| GET    | `/api/v1/projects/:id`             | Retrieve project details    |
| PATCH  | `/api/v1/projects/:id`             | Update project metadata     |
| DELETE | `/api/v1/projects/:id`             | Remove project registration |
| GET    | `/api/v1/projects/:id/git`         | Retrieve Git status         |
| GET    | `/api/v1/projects/:id/git/commits` | Retrieve recent commits     |
| GET    | `/api/v1/projects/:id/processes`   | List managed processes      |
| POST   | `/api/v1/projects/:id/processes`   | Start an approved process   |
| POST   | `/api/v1/processes/:id/stop`       | Stop a managed process      |

These endpoints are a draft. Request schemas, response formats, validation rules, and error codes should be defined in the API contract before implementation.

Stop and other terminal lifecycle actions use POST action endpoints rather than DELETE, reserving DELETE for resource deletion only.

### 8.1.1 Git Accounts

One repository has one selected Git account, used for its commits and for its HTTPS authentication. An account is a `host` and `username` that is signed in on this device or was added manually. Every response uses the standard `data` envelope.

| Method | Endpoint                                      | Input                                   | `data`                       | Errors             |
| ------ | --------------------------------------------- | --------------------------------------- | ---------------------------- | ------------------ |
| GET    | `/api/git-accounts`                           | -                                       | `TGitAccount[]`              | -                  |
| POST   | `/api/git-accounts`                           | `host`, `username`, `name`, `email`     | `TGitAccount`                | 400, 409           |
| PUT    | `/api/git-accounts`                           | query: `host`, `username`; body as POST | `TGitAccount`                | 400, 404, 409      |
| DELETE | `/api/git-accounts`                           | query: `host`, `username`               | null                         | 400, 404, 409      |
| GET    | `/api/git-accounts/identity-options`          | query: `host`, `username`               | `TGitIdentityOption[]`       | 400, 404           |
| PUT    | `/api/git-accounts/identity`                  | `host`, `username`, `name`, `email`     | `TGitAccount`                | 400, 404           |
| GET    | `/api/git-accounts/global`                    | -                                       | `TGitGlobalDefault`          | 500                |
| PUT    | `/api/git-accounts/global`                    | `host`, `username`                      | `TGitGlobalIdentity`         | 400, 404, 409, 503 |
| DELETE | `/api/git-accounts/login`                     | query: `host`, `username`, `source`     | null                         | 400, 404, 503      |
| GET    | `/api/projects/:projectId/git/account`        | -                                       | `TRepositoryAccount` or null | 404                |
| PUT    | `/api/projects/:projectId/git/account`        | `host`, `username`, `replaceExisting`   | `TRepositoryAccount`         | 400, 404, 409      |
| DELETE | `/api/projects/:projectId/git/account`        | -                                       | `TRepositoryAccount`         | 404, 409           |
| POST   | `/api/projects/:projectId/git/account/check`  | -                                       | `TGitConnectionCheck`        | 404, 409           |
| PUT    | `/api/projects/:projectId/git/account/remote` | `remote`, `protocol`                    | `TRepositoryAccount`         | 400, 404, 409      |
| GET    | `/api/git-ssh-keys`                           | -                                       | `TSshKeyFile[]`              | -                  |
| DELETE | `/api/git-ssh-keys`                           | query: `path`                           | null                         | 400, 403, 404      |
| GET    | `/api/git-ssh-keys/account`                   | query: `host`, `username`               | `TGitSshKey` or null         | 400, 404, 503      |
| POST   | `/api/git-ssh-keys/account`                   | `host`, `username`                      | `TGitSshKey`                 | 400, 404, 409, 503 |
| PUT    | `/api/git-ssh-keys/account`                   | `host`, `username`, `path`              | `TGitSshKey`                 | 400, 404, 409, 503 |
| POST   | `/api/git-ssh-keys/account/check`             | `host`, `username`                      | `TSshKeyCheck`               | 400, 404, 409, 503 |
| POST   | `/api/git-ssh-keys/account/trust-host`        | `host`, `username`, `hostFingerprint`   | `TSshKeyCheck`               | 400, 404, 409, 503 |
| POST   | `/api/git-ssh-keys/account/forget-host`       | `host`, `username`                      | `TSshKeyCheck`               | 400, 404, 409, 503 |
| GET    | `/api/git-ssh-keys/account/usage`             | query: `host`, `username`               | `TSshKeyUsage`               | 400, 404, 409      |
| DELETE | `/api/git-ssh-keys/account`                   | query: `host`, `username`               | null                         | 400, 404           |

- Detection is read-only and returns host, username, and source, never a token. A missing tool is skipped.
- A manual account covers a login DevEye cannot detect, on any OS. No helper is written for it, so Git uses the helpers of the machine, and DevEye cannot know if it is signed in. A detected login takes precedence.
- PUT and DELETE `/api/git-accounts` change a manual account in DevEye only. Both return 409 for a detected account. While a project uses the account, it cannot be removed and its host and username cannot change.
- SSH keys stay in their files. The database keeps only a path, and no response contains a private key. POST generates an Ed25519 key without a passphrase in `~/.ssh/deveye`, which only the user can read, under a free name, so it never replaces a file. PUT accepts only a listed key. DELETE of an account's key makes the account forget it and keeps the files. DELETE of a key deletes its files, only if DevEye generated it, and makes every account forget it.
- `check` signs in to the site with the account's key only and tells who the site takes it for. GitHub.com and GitLab.com are compared with the fingerprints they publish. Another unknown server is trusted only after the user confirms its fingerprint, in `~/.ssh/deveye/known_hosts`. `forget-host` removes a replaced server from there. Each account has an SSH config in `~/.ssh/deveye`; `~/.ssh/config` and `~/.ssh/known_hosts` are never changed.
- `identity-options` asks the provider through its CLI. When it reports nothing, the global Git identity is returned with `isFallback`. Neither is assumed; the user chooses.
- Selecting writes only the repository's local Git config: `user.name`, `user.email`, and `credential.<origin>.helper` and `.username` for its HTTP(S) remotes on the account's host. No token is stored. Selecting never changes global config or remote URLs.
- Values DevEye replaces are kept in `deveye.previousconfig` in the same local config and are put back by DELETE, and when the project is deleted from DevEye. Only keys DevEye writes are put back.
- While an account is selected, its login settings follow its SSH key and the project's remotes: they are applied again when the key changes or the project is read. A new commit identity still waits until the account is selected again.
- PUT `remote` is the only operation that changes a remote URL, and only on request: it switches one remote of the selected account between HTTPS and SSH and applies the account. Switching to SSH first signs in with the account's key. Nothing changes when a check fails, and the URL is put back when the account cannot be applied. It returns 409 for a remote with several URLs or a push URL.
- PUT returns 409 when the account is signed out, has no commit email, has no matching remote, or would replace the repository's own config without `replaceExisting`.
- PUT `global` is the only operation that changes global config: it replaces `user.name` and `user.email`, and makes a GitHub CLI account the active one. Both are undone together when a step fails.
- An SSH remote on the account's host uses the account's SSH key, if it has one, through `core.sshCommand` with the account's own SSH config. SSH aliases, other hosts, and accounts without a key keep the user's SSH settings; only the commit identity applies to them.
- No login is configured for a plain HTTP remote, except on the loopback interface.
- `check` contacts the remote with an empty dry-run push, which needs a login even for a public repository, and runs only on request.

### 8.2 WebSocket Events

The WebSocket gateway will support real-time process information.

Proposed events:

- `process.status`
- `process.log`
- `process.exit`
- `process.error`

Each event should include the process ID and a timestamp. Log events should distinguish standard output from standard error.

Clients should subscribe only to processes they are authorized to access.

---

## 9. Process Management

Process management is one of the most security-sensitive components because it can execute programs on the host machine.

### 9.1 Execution Flow

1. The user selects a registered project.
2. The frontend requests an approved process action.
3. The backend validates the project, process type, and requested operation.
4. The process manager resolves the configured executable and arguments.
5. The operating system starts the process.
6. The backend records the process state.
7. Logs and status changes are streamed to the frontend.
8. On exit, the backend records the exit status and updates the UI.

### 9.2 Execution Restrictions

- Do not expose unrestricted shell execution to the frontend.
- Prefer executable-plus-argument arrays over interpolated shell strings.
- Define supported process types and permitted arguments.
- Validate working directories against registered project paths.
- Track processes started by the application.
- Handle child processes and shutdown behavior deliberately.
- Do not assume a stored PID is still valid after an application restart.

The initial implementation should prioritize predictable behavior for supported development commands rather than attempting to support every possible terminal workflow.

---

## 10. Git Integration

The MVP will use the installed Git CLI to inspect local repositories.

### 10.1 Supported Operations

- Detect whether a registered project contains a Git repository.
- Retrieve the current branch.
- Retrieve working-tree status and changed-file counts.
- Display recent commits.
- Select the Git account a project commits and authenticates with.
- Report Git errors in a user-friendly format.

### 10.2 Constraints

- Git operations must run against validated repository directories.
- The MVP will not automatically commit, push, reset, or delete branches.
- Repository credentials will not be collected or stored by the application.
- Git errors must not crash the backend.
- Git operations should use timeouts and handle large repositories appropriately.

Remote GitLab and GitHub API integrations will be considered separately from local Git operations.

---

## 11. Security Architecture

Even a local application needs security controls because it can access files and execute processes.

### MVP Requirements

**Network exposure**

- Bind the local agent to the loopback interface.
- Do not expose it to the local network by default.
- Do not expose it publicly without a separate security design.

**Browser request protection**

- Validate allowed origins and hosts.
- Use an appropriate local authentication or request-protection mechanism for sensitive operations.
- Apply strict WebSocket origin and connection checks.
- Do not treat CORS as authentication.

**Input validation**

- Validate all request bodies, IDs, paths, and arguments.
- Reject paths outside the permitted project directories.
- Avoid arbitrary shell command construction.
- Apply timeouts and resource limits to managed processes.

**Secrets**

- Never commit credentials or local environment files.
- Do not log access tokens or secrets.
- Use environment variables or appropriate operating-system secret storage when needed.

**Operational safety**

- Confirm potentially destructive operations.
- Handle unexpected process exits.
- Log relevant security and execution failures.
- Keep the application and dependencies updated.

The exact local authentication mechanism should be selected before implementation. The fact that a service listens on localhost does not automatically make its endpoints safe.

---

## 12. Error Handling and Observability

The application should handle expected failures explicitly.

Examples include:

- Invalid or inaccessible project directory.
- Missing Git installation.
- Directory that is not a Git repository.
- Port already in use.
- Process startup failure.
- Process termination.
- Database connection failure.
- WebSocket disconnection.

The API should return consistent error responses. The frontend should display actionable messages instead of raw stack traces.

The backend should use structured application logs, with sensitive values redacted. Live development-process logs are separate from application diagnostic logs.

---

## 13. Testing Strategy

**Unit tests**

- Project path validation.
- Git output parsing.
- Process state transitions.
- API input validation.
- Domain service behavior.

**Integration tests**

- Project registration and persistence.
- Database migrations.
- Git operations against temporary repositories.
- Process startup, logging, and termination.

**End-to-end tests**

- Register a project.
- View Git status.
- Start an approved development process.
- Receive live logs.
- Stop the process.
- Verify the resulting state.

Tests that execute processes should use controlled temporary directories and test commands. They should never rely on a developer's real project directories.

---

## 14. Repository and Development Setup

Feature descriptions live in the repository README rather than in this document; this plan covers architecture and decisions.

### 14.1 Monorepo Structure

Proposed monorepo structure:

```text
deveye/
├── apps/
│   ├── web/                    # React + Vite frontend
│   └── agent/                  # NestJS local backend
├── packages/
│   └── shared/                 # Shared contracts and types
├── docs/
│   ├── project-overview.md
│   ├── requirements.md
│   ├── architecture.md
│   ├── api-contract.md
│   └── development-setup.md
├── prisma/
│   └── schema.prisma
├── .github/
├── .gitignore
├── package.json
├── pnpm-workspace.yaml
└── README.md
```

The exact placement of the Prisma schema should be decided during project scaffolding and kept consistent with the chosen workspace configuration.

### 14.2 Development Environment

The initial development setup should provide:

- Node.js and pnpm.
- Git.
- PostgreSQL, running locally or through Docker.
- Environment configuration for the backend.
- Database migration commands.
- Commands to run the frontend and backend.
- Commands to execute unit, integration, and end-to-end tests.

The frontend and backend can initially run as separate development services. A unified command can be introduced once the workspace scripts are configured.

### 14.3 GitHub Workflow

- `main` contains reviewed, stable code.
- Feature branches use a descriptive convention, for example `feat/project-registration`. Issue identifiers are tracked through GitHub; branch naming should be finalized during Phase 1.
- Changes are submitted through merge requests.
- GitHub Actions run linting, type checking, tests, and production builds.
- Feature descriptions live in the repository README. No Jira project is used.

---

## 15. Implementation Phases

### Phase 1: Foundation

- Create the GitHub repository and workspace.
- Set up React, Vite, and NestJS.
- Configure TypeScript, linting, formatting, and testing.
- Configure PostgreSQL and Prisma.
- Add the health endpoint.
- Document local setup instructions.

### Phase 2: Project Management

- Register and list projects.
- Validate project directories.
- Persist project metadata.
- Implement project details and error states.

### Phase 3: Git Integration

- Detect Git repositories.
- Display branches and working-tree status.
- Display recent commits.
- Handle Git errors and timeouts.

### Phase 4: Process Management and Logs

- Implement approved process definitions.
- Start and stop processes.
- Track process lifecycle.
- Stream logs through WebSockets.
- Handle unexpected termination.

### Phase 5: Stabilization

- Add integration and end-to-end tests.
- Validate local-agent security.
- Improve error handling.
- Document known limitations.
- Demonstrate the complete MVP workflow.

### Future Phase: Remote Environments

- Define the agent registration and communication protocol.
- Introduce authentication and authorization.
- Add remote server connections.
- Integrate hosted repository and CI/CD APIs.
- Evaluate hosted deployment and multi-user requirements.

---

## 16. Decisions

Decisions made so far (2026-10-14):

- **Backend:** NestJS.
- **Database:** PostgreSQL, later replaced by SQLite. The original reasoning: it needs a local instance (probably easiest through Docker), but that's fine. If we ever split the app into microservices we can revisit storage, but that's not an MVP thing.
- **Execution:** In the MVP the NestJS backend just runs on the local machine, no separate agent. Machine-facing stuff stays behind adapters (process manager, Git CLI) so we could pull an agent out later if we really need one.
- **Work tracking:** No Jira. Features go in the README, GitHub handles everything else.

Still to figure out before implementation:

- Which OS we target first (Windows, Linux, or both).
- Which dev commands the MVP will actually support.
- How to protect sensitive endpoints (localhost alone isn't enough).
- The serving setup for a production-style local build (finalize during Phase 1, see 3.1).
- Whether the default NestJS Express adapter is fine.

---

## 17. Definition of Done for the MVP

The MVP is ready for demonstration when a developer can:

- Register an existing local project without copying its files.
- View all registered projects.
- Inspect Git status, branch, and recent commits.
- Start and stop a supported development process.
- View live process logs and errors.
- Recover gracefully from invalid paths and failed process starts.
- Restart the application without losing registered project metadata.
- Run the automated test suite successfully.
- Set up the application using documented instructions.

The MVP does not need remote access, team accounts, or deployment management to meet this definition.

---

## Final Recommendation

Build the initial product as a local-first React dashboard backed by a modular NestJS application. Use REST for standard operations, WebSockets for live process updates, Git CLI for local repository information, and a dedicated process manager for controlled execution.

PostgreSQL keeps a path open to a future hosted, multi-user product and to a possible microservice split that could revisit storage options.

Keep the initial scope narrow, define clear interfaces between modules, and introduce remote agents only when remote execution becomes a real requirement rather than a hypothetical feature.
