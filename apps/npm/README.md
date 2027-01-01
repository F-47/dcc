<p align="center">
  <img src="https://deveye.vercel.app/logo.svg" width="120" alt="DevEye logo" />
</p>

<h1 align="center">DevEye</h1>

<p align="center">One window for all your dev projects: dev servers, Git, terminals and AI coding tools.</p>

<p align="center">
  <a href="https://github.com/F-47/deveye/actions/workflows/checks.yml?query=branch%3Amain"><img src="https://github.com/F-47/deveye/actions/workflows/checks.yml/badge.svg?branch=main" alt="Checks" /></a>
  <a href="https://www.npmjs.com/package/@f47/deveye"><img src="https://img.shields.io/npm/v/%40f47%2Fdeveye" alt="npm version" /></a>
  <a href="https://github.com/F-47/deveye/releases"><img src="https://img.shields.io/github/downloads/F-47/deveye/total" alt="GitHub downloads" /></a>
  <a href="https://github.com/F-47/deveye/blob/main/LICENSE"><img src="https://img.shields.io/github/license/F-47/deveye" alt="MIT license" /></a>
  <a href="https://github.com/F-47/deveye/stargazers"><img src="https://img.shields.io/github/stars/F-47/deveye" alt="GitHub stars" /></a>
</p>

<p align="center">
  <a href="https://deveye.vercel.app">Website</a>
  &nbsp;•&nbsp;
  <a href="https://github.com/F-47/deveye/releases/latest">Download</a>
  &nbsp;•&nbsp;
  <a href="https://github.com/F-47/deveye">GitHub</a>
  &nbsp;•&nbsp;
  <a href="https://github.com/F-47/deveye/blob/main/CHANGELOG.md">Changelog</a>
</p>

```bash
npx @f47/deveye
```

![The DevEye dashboard with four projects and three running dev servers](https://deveye.vercel.app/screenshots/dashboard.png)

## What is DevEye?

DevEye is the home for all your dev projects and the AI tools you build them with. It helps you:

- **Understand a project fast:** your AI tool writes a summary with where to start, how to set it up, and diagrams of its architecture, data and main flows.
- **Keep track of everything:** Git changes, running servers, todos, bookmarks and stats for every project, in one place.
- **Get more from AI:** create subagents, chain them into workflows, and manage skills, rules and MCP servers for Claude Code, Codex, OpenCode and Antigravity.
- **See what your AI uses:** tokens per day, model and project, with the cost where the tool records it.
- **Hand work over:** let AI finish your todos and fix failing tests, and get an alert when it needs you.

It runs on your own computer, with no account and no tracking. The command above opens it in your browser, already signed in. Press Ctrl+C to stop it and its dev servers.

## Features

- **Projects:** all your project folders in one list, with their language, framework and packages.
- **Project summary:** your AI tool explains a project, with diagrams of its architecture, data and main flows.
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
