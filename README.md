<p align="center">
  <img src="apps/site/public/logo.svg" width="120" alt="DevEye logo" />
</p>

<h1 align="center">DevEye</h1>

<p align="center">One window for all your dev projects: dev servers, Git, terminals and AI coding tools.</p>

<p align="center">
  <a href="https://github.com/F-47/deveye/actions/workflows/checks.yml?query=branch%3Amain"><img src="https://github.com/F-47/deveye/actions/workflows/checks.yml/badge.svg?branch=main" alt="Checks" /></a>
  <a href="https://www.npmjs.com/package/@f47/deveye"><img src="https://img.shields.io/npm/v/%40f47%2Fdeveye" alt="npm version" /></a>
  <a href="https://github.com/F-47/deveye/releases"><img src="https://img.shields.io/github/downloads/F-47/deveye/total" alt="GitHub downloads" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/F-47/deveye" alt="MIT license" /></a>
  <a href="https://github.com/F-47/deveye/stargazers"><img src="https://img.shields.io/github/stars/F-47/deveye" alt="GitHub stars" /></a>
</p>

<p align="center">
  <a href="https://deveye.vercel.app">Website</a>
  &nbsp;•&nbsp;
  <a href="https://github.com/F-47/deveye/releases/latest">Download</a>
  &nbsp;•&nbsp;
  <a href="https://www.npmjs.com/package/@f47/deveye">npm</a>
  &nbsp;•&nbsp;
  <a href="CHANGELOG.md">Changelog</a>
</p>

![The DevEye dashboard with four projects and three running dev servers](apps/site/public/screenshots/dashboard.png)

## What is DevEye?

DevEye is the home for all your dev projects and the AI tools you build them with. It helps you:

- **Understand a project fast:** your AI tool writes a summary with where to start, how to set it up, and diagrams of its architecture, data and main flows.
- **Keep track of everything:** Git changes, running servers, todos, bookmarks and stats for every project, in one place.
- **Get more from AI:** create subagents, chain them into workflows, and manage skills, rules and MCP servers for Claude Code, Codex, OpenCode and Antigravity.
- **See what your AI uses:** tokens per day, model and project, with the cost where the tool records it.
- **Hand work over:** let AI finish your todos and fix failing tests, and get an alert when it needs you.

It runs entirely on your own machine: a React web app talks to a local NestJS **agent**, which reads project folders, runs Git and starts processes. Projects stay where they are; DevEye only stores their path and its own data.

**Status:** in active development. Open problems are listed in [KNOWN-ISSUES.md](KNOWN-ISSUES.md).

## Features

- **Projects:** register local folders and detect their framework, language, package manager and monorepo packages. Removing a project never deletes its files.
- **Project summary:** your AI tool explains a project: where to start, setup, architecture, data model, main flows and security.
- **Git:** branch, changed files, branches and commit history.
- **Git accounts:** choose which account a project commits and signs in with, including SSH keys. DevEye stores no Git tokens; Git gets them from GitHub CLI, GitLab CLI or the credential manager.
- **Commands:** add a short name for a command or script once and use it in PowerShell, cmd, bash, zsh and fish. DevEye detects the ones you already have, so you can add them in one click.
- **Dev servers:** start, stop and restart package scripts or commands, with live logs and port checks.
- **Workflows:** start several servers and commands together, in order or in parallel.
- **Terminals:** run AI tools and shells inside DevEye, with alerts when a tool finishes or needs input.
- **AI tools:** skills, subagents, workflows, memory, MCP servers, permissions and token usage. Claude Code, Codex, OpenCode and Antigravity are supported, but not every feature covers every tool.
- **Your own look:** change colors, the font, the menu (sidebar, icons, top bar or hidden) and the status bar, or add your own command buttons and keyboard shortcuts, in `~/.deveye/ui/ui.json`, by hand or by asking an AI tool to read the `AGENTS.md` next to it. You can save several looks and switch between them in Settings. Changes show right away.
- **MCP server:** let AI tools see your projects, Git and Docker status, dev servers and todos, and run dev servers, tests and saved workflows. It is off until you turn it on in the MCP servers page, where you can connect each tool in one click or let them only look.
- **Docker:** view a project's Compose services, their status and port conflicts. DevEye doesn't start or stop containers.
- **Code viewer, bookmarks, todos and stats.**

![The AI overview with token usage for Claude Code, OpenCode and Codex](apps/site/public/screenshots/ai-overview.png)

![The dev servers page with three running servers](apps/site/public/screenshots/dev-servers.png)

### Out of scope

Remote servers, cloud deployment, team accounts and hosted use.

## Install

On Windows, in PowerShell:

```powershell
irm https://deveye.vercel.app/install.ps1 | iex
```

On Linux:

```sh
curl -fsSL https://deveye.vercel.app/install.sh | sh
```

Both get the newest installer from the [releases page](https://github.com/F-47/deveye/releases), where you can also download it yourself. On Linux it is the `.deb`, the `.rpm` or the AppImage, depending on the system.

To run DevEye in your browser instead, also on macOS, with Node.js 24 or 26:

```sh
npx @f47/deveye
```

## Getting started

These steps run DevEye from its source code.

You need Git, Node.js 26 (the version CI uses) and pnpm. The exact pnpm version is in `package.json` under `packageManager`.

1. Install the dependencies:

   ```bash
   pnpm install
   ```

2. Create `apps/agent/.env`, so development doesn't use your real DevEye database:

   ```dotenv
   DATABASE_URL="file:./dev.db"
   ```

3. Build the shared package and the database client:

   ```bash
   pnpm build:shared
   pnpm -C apps/agent exec prisma generate
   ```

4. Start the agent and the web app in two terminals:

   ```bash
   pnpm dev:agent
   pnpm dev:web
   ```

5. Open <http://localhost:4173> and enter the 6-digit pairing code printed by the agent. The code expires after 5 minutes; restart the agent to get a new one.

### Agent settings

| Variable       | Default                                       | Purpose                                                        |
| -------------- | --------------------------------------------- | -------------------------------------------------------------- |
| `DATABASE_URL` | `file:~/.deveye/deveye.db`                    | Path of the SQLite database                                    |
| `PORT`         | `4777`                                        | Agent port                                                     |
| `CORS_ORIGINS` | `http://localhost:4173,http://127.0.0.1:4173` | Other web origins that may call the API. None in the built app |

The agent creates and updates the database when it starts. Before updating an existing one, it saves a copy next to it, named `<database>.before-<migration>`.

If you change `PORT`, update the proxy in `apps/web/vite.config.ts` too.

### Without the Vite server

The agent also serves the built web app, so one process is enough:

```bash
pnpm build:web
pnpm build:agent
pnpm -C apps/agent start:prod
```

This opens <http://127.0.0.1:4777> in your browser, already signed in through a link that works once and expires after a minute. If the browser doesn't open, open that address and enter the pairing code from the terminal.

### Desktop app

`apps/desktop` is a Tauri app that runs the agent in the background and shows the web app in its own window. Users need neither this repository nor Node.js, because the app ships its own copy. Building it needs [Rust and the Tauri prerequisites](https://tauri.app/start/prerequisites/).

```bash
pnpm -C apps/desktop build:agent
pnpm -C apps/desktop dev
```

`build:agent` puts the agent, the web app and Node.js in `apps/desktop/build/agent`, for the operating system and processor type it runs on. Run it again after changing the agent or the web app.

To build the installers:

| Command                            | Needs   | Result                                                                      |
| ---------------------------------- | ------- | --------------------------------------------------------------------------- |
| `pnpm -C apps/desktop build`       | Windows | `-setup.exe` in `apps/desktop/src-tauri/target/release/bundle/nsis`         |
| `pnpm -C apps/desktop build:linux` | Docker  | `.deb`, `.rpm` and `.AppImage` in `apps/desktop/build/linux`, on any system |

The Linux files need x64 and at least Ubuntu 22.04 or a distribution of similar age.

These builds have version `0.0.0`. To publish a real version, push a tag from `main`: `git tag v0.1.0`, then `git push origin v0.1.0`. GitHub Actions builds the Windows and Linux installers, adds them to a new GitHub release and then publishes the [npm package](#npm-package).

Installed apps look for the newest release when they start, and from **Check for updates** in the tray menu. They only install updates signed with DevEye's own key, which is the `TAURI_SIGNING_PRIVATE_KEY` secret on GitHub. Without that key, installed apps can't be updated anymore, so keep a backup of it.

The installers aren't signed, so Windows may warn about an unknown publisher. Choose **More info**, then **Run anyway**.

Closing the window keeps DevEye running in the tray. **Quit DevEye** in the tray menu stops the agent, its dev servers and all terminals, and asks first if terminals are still running. On a Linux desktop without a tray, such as plain GNOME, closing the window quits instead.

In development, the app uses `PORT` and `DATABASE_URL` from the terminal, so it can run next to `pnpm dev:agent`. The agent's log is `agent.log` in the app's log folder, which is `%LOCALAPPDATA%\dev.deveye.desktop\logs` on Windows and `~/.local/share/dev.deveye.desktop/logs` on Linux.

### npm package

`apps/npm` builds the `@f47/deveye` npm package, which starts the agent and opens the web app in the browser.

```bash
pnpm -C apps/npm build
npm install -g ./apps/npm/build/package
```

It works with Node.js 24 and 26. A package to publish has to be built on Linux x64, because the terminals there need a file that only Linux can compile. GitHub Actions builds one and tries it on Windows, macOS and Linux.

A version tag publishes the package without a stored token, because npm trusts `release.yml` in this repository. Renaming that file or the repository means setting up the trusted publisher again in the package settings on npm.

### Platform support

DevEye is developed mainly on Windows. The desktop app also runs on Linux; there is no macOS version. Opening a workflow step in a separate terminal window works only there.

## Architecture

| Folder            | Contents                                                                |
| ----------------- | ----------------------------------------------------------------------- |
| `apps/web`        | React, Vite, TypeScript, Tailwind CSS, shadcn/ui, TanStack Query, axios |
| `apps/agent`      | NestJS REST API and Socket.IO, Prisma on SQLite                         |
| `apps/desktop`    | Tauri window that ships and runs the agent                              |
| `apps/npm`        | npm package that runs the agent and opens the browser                   |
| `packages/shared` | zod schemas and types used by both apps                                 |

REST handles actions and data. Socket.IO carries dev server logs, terminal input and output, and terminal alerts.

### Security

The agent can run commands with the user's own permissions, so access to it is restricted:

- It listens on `127.0.0.1` only and rejects requests whose `Host` is not `localhost` or `127.0.0.1` with the agent's port.
- Browser requests and sockets are limited to the origins in `CORS_ORIGINS`.
- Every route needs a session token from pairing, except pairing and the sign-in link, the health check, terminal alerts and the MCP server. Alerts and the MCP server use their own tokens.
- Session tokens last 30 days in development and until the agent stops in the built app. The database stores only their hash.
- The MCP server is off by default. Its token stays valid across restarts, in `~/.deveye/mcp-token`, until you turn the server off. Through it, AI tools can only start scripts from a project's `package.json` and workflows you saved, not their own commands. With "Look only" on, they can't start or change anything.
- The sign-in link's secret is passed through a private file in `~/.deveye`, or a pipe in the desktop app, never on a command line or in a request's address. The desktop app creates no pairing code, because its log is a file.
- Command buttons from `ui.json` run only after the user approves the exact name, command and folder. Approvals are kept in the database, not in that file.
- The desktop window loads only DevEye's own pages. They can move, resize and close the window through Tauri, and nothing else. Other links open in the browser.

## Documentation

- [apps/agent/README.md](apps/agent/README.md): how the backend is organized
- [CONTRIBUTING.md](CONTRIBUTING.md): how to report a bug or send a change
- [AGENTS.md](AGENTS.md): commands, folder structure and Git conventions
- [GLOSSARY.md](GLOSSARY.md): terms used in the code

## License

[MIT](LICENSE)

The desktop app also contains software from other projects. Their licenses are in `THIRD-PARTY-LICENSES.txt`, in the `agent` folder of the installed app. `build:agent` collects them, which needs Rust and a network connection.
