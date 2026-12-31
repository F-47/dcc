# DevEye

One window for all your dev projects: dev servers, Git, terminals and AI coding tools. It runs on your own computer, with no account and no tracking.

```bash
npx @f47/deveye
```

DevEye opens in your browser, already signed in. Press Ctrl+C to stop it and its dev servers.

![The DevEye dashboard with four projects and three running dev servers](https://deveye.vercel.app/screenshots/dashboard.png)

## Features

- **Projects:** all your project folders in one list, with their language, framework and packages.
- **Dev servers:** start, stop and restart them, with live logs and port checks.
- **Git:** see the branch, changed files and history, and choose which account each project uses.
- **Terminals:** run AI tools and shells side by side, and get an alert when one needs you.
- **AI tools:** skills, subagents, MCP servers, permissions and token usage for Claude Code, Codex, OpenCode and Antigravity. Not every tool supports every feature.
- **MCP server:** let your AI tools read logs, run tests and start dev servers through DevEye. It's off until you turn it on.
- **Workflows and commands:** start several servers together, and use your own short commands in every shell.
- **And more:** Docker status, `.env` files, todos, bookmarks, stats and a code viewer.

![The AI overview with token usage for Claude Code, OpenCode and Codex](https://deveye.vercel.app/screenshots/ai-overview.png)

![The dev servers page with three running servers](https://deveye.vercel.app/screenshots/dev-servers.png)

## Install

To keep DevEye installed:

```bash
npm install -g @f47/deveye
deveye
```

You need Git and Node.js 24 or 26. It works on Windows, macOS and Linux (x64, Ubuntu 22.04 or similar and newer).

On Windows and Linux there is also a [desktop app](https://github.com/F-47/deveye#install) with a tray icon, notifications and automatic updates. Both use the same data in `~/.deveye`, so run one at a time.

## Links

- [Website](https://deveye.vercel.app)
- [Source code](https://github.com/F-47/deveye)
- [Report a problem](https://github.com/F-47/deveye/issues)

MIT licensed. The licenses of the software inside the package are in `THIRD-PARTY-LICENSES.txt`.
