# DevEye agent

The local NestJS backend of DevEye. It reads project folders, runs Git and other tools, starts processes, and serves the web app over REST and Socket.IO. To set it up, follow the [main README](../../README.md#getting-started).

## Commands

Run these from the repository root:

| Task              | Command                                                    |
| ----------------- | ---------------------------------------------------------- |
| Run with reload   | `pnpm dev:agent`                                           |
| Build             | `pnpm build:agent`                                         |
| Lint              | `pnpm -C apps/agent lint`                                  |
| Test              | `pnpm -C apps/agent test`                                  |
| Integration tests | `pnpm -C apps/agent test:integration`                      |
| Browser tests     | `pnpm -C apps/agent test:browser`                          |
| Apply migrations  | `pnpm -C apps/agent exec prisma migrate deploy`            |
| Create migration  | `pnpm -C apps/agent exec prisma migrate dev --name <name>` |

Before running browser tests for the first time, install Chromium with `pnpm -C apps/agent exec playwright install chromium`. On Linux, install its system dependencies with `pnpm -C apps/agent exec playwright install-deps chromium` if needed.

## How a request is handled

All routes start with `/api`.

1. `LocalHostMiddleware` rejects requests that don't target the local agent.
2. `AuthGuard` checks the bearer token, unless the route is marked `@Public()`.
3. `ZodBody` and `ZodQuery` validate input with schemas, mostly from `@deveye/shared`. Invalid input returns 400.
4. The controller calls its service, which holds the logic.
5. `TransformInterceptor` wraps the result as `{ data, statusCode, message }`. File streams are sent as they are.
6. `ApiExceptionsFilter` returns errors in the same shape, with `data: null`. A Prisma unique conflict becomes 409 and a missing record 404. Unexpected errors are logged and return a generic 500.

Sockets skip this path: `LocalSocketAdapter` checks their host and origin, and `SocketSessionGateway` checks the token once, when they connect. Signing out closes the open sockets of that session, and so does its expiry, within a minute. Declare a gateway with `@AgentGateway()`, so it shares the server these checks run on.

## Modules

Each folder in `src/` is one feature.

| Folder                        | Responsibility                                                      |
| ----------------------------- | ------------------------------------------------------------------- |
| `auth`                        | Pairing code, sessions and the global guard                         |
| `projects`                    | Registered projects, stack detection and package scripts            |
| `git`                         | Runs Git, parses its output, and backs up and restores local config |
| `git-accounts`                | Detected and manual accounts, and the global identity               |
| `git-ssh-keys`                | SSH keys per account and trusted hosts                              |
| `project-git-account`         | Applies an account to one project                                   |
| `dev-servers`                 | Starts and stops processes and streams their logs                   |
| `workflows`                   | Saved workflows and the runner that starts their steps              |
| `agent-terminals`             | Terminals, which run in a separate host process, and their alerts   |
| `ai-tools`                    | Skills, subagents, AI workflows, memory, MCP, permissions and usage |
| `mcp-server`                  | DevEye's own MCP server, its tools and its token                    |
| `docker`                      | Compose services, container status and port conflicts               |
| `editors`                     | Opens projects and files in editors, terminals and Git websites     |
| `files`, `bookmarks`, `todos` | Code viewer, saved code locations and project todos                 |
| `env-files`                   | Lists the project's `.env` files and changes their values           |
| `project-summary`             | Asks an AI tool to describe a project                               |
| `ssh-servers`                 | Saved SSH servers and the questions ssh asks while connecting       |
| `ui-config`                   | Colors, layout and command buttons from `~/.deveye/ui/ui.json`      |
| `desktop`                     | Messages to and from the desktop app                                |
| `stats`                       | Commit activity, unsaved work, todos and languages across projects  |
| `health`                      | Uptime check; it doesn't test the database                          |
| `common`, `config`, `prisma`  | Shared code, environment settings and the database client           |

## What is stored where

- **SQLite:** projects, todos, bookmarks, workflows, Git accounts and session token hashes. The schema is in `prisma/schema.prisma`.
- **Memory:** dev servers, their last 1,000 log lines, and workflow runs. These are lost when the agent stops.
- **Terminal host:** terminals and their recent output. They survive an agent restart.
- **Project's local Git config:** the selected account's settings, plus a backup of the values they replaced.
