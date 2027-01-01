# Changelog

What changed in each release of DevEye, newest first. Installers are on the [releases page](https://github.com/F-47/deveye/releases).

## 0.6.1 - 2027-01-01

**Changed**

- Point at a button that is turned off to see why

**Fixed**

- An app whose name is the same as its folder no longer shows that name twice

## 0.6.0 - 2027-01-01

**Added**

- Folders with several apps, such as a frontend next to its services, show how many apps they hold
- Add an app folder the scan missed, and rename or hide the ones it found. Your choices stay after "Scan again"
- Java services show Spring Boot, Quarkus or Micronaut, and Gradle or Maven. Services listed in `settings.gradle` are found even without a build file of their own
- C# projects (`.csproj`) are found inside a folder with several apps

**Changed**

- The eye in the logo looks around and blinks while DevEye starts
- DevEye follows your system's light or dark mode until you choose one under Theme

**Fixed**

- An app without a `package.json` no longer shows the package manager of the folder above it

## 0.5.0 - 2026-12-31

**Added**

- Ask your AI tool for a new layout, not only new colors: the menu along the top, only icons, or hidden behind a button, another font, and see-through "glass" backgrounds
- Your AI tool can write its own styles in `ui.css`, so it can change any part of DevEye's look. Saved looks keep them
- Mods: your AI tool can add its own pages, panels and small widgets to the menu, dashboard, projects, sidebar and bottom bar, or replace a DevEye page with its own. A mod runs in a closed frame without internet access, and only presses command buttons you approved
- Build your own window layout: any number of bars on any side, with the menu, terminals, buttons and mods where you want them, and mods that float above the page
- Ctrl+Alt+Shift+R brings DevEye's own look back if a change goes wrong
- "Copy prompt" on the MCP servers page, to paste into the chat of any AI tool
- Connect SSH key replaces Discover SSH accounts: see your keys, choose the site each one belongs to, or type your company's own Git site
- Delete any SSH key from the Connect SSH key window, after a warning that it can't be undone

**Changed**

- "SSH" in the menu is now called "SSH Servers"

**Fixed**

- "Copy setup" on the MCP servers page copies one line, so places that take a single line no longer paste only `{`. It also works in Claude Code's settings file now
- "Sync to all tools" no longer stops halfway when two tools have their own copy of the same skill
- The icons of a project no longer show on top of the header while you scroll the dashboard

## 0.4.4 - 2026-12-31

**Changed**

- The npm page has the DevEye logo and explains what DevEye is

## 0.4.2 - 2026-12-31

**Changed**

- The npm page lists the features and shows screenshots

## 0.4.0 - 2026-12-31

**Added**

- Discover SSH accounts: find the GitHub, GitLab and other Git accounts your SSH keys belong to, and add them with their key
- DevEye in the browser: `npx @f47/deveye` runs it without installing the app, also on macOS. It needs Node.js 24 or 26

**Changed**

- Smaller downloads, most of all on Linux
- The Linux install command only refreshes the package lists when it has to

**Fixed**

- Codex usage no longer counts text it re-read from its cache, which made it look many times higher

## 0.3.0 - 2026-12-30

**Added**

- Connect Claude Code, Codex, OpenCode or Antigravity to DevEye's MCP server in one click
- AI tools can run your tests, start and stop your saved workflows, and see Docker status through the MCP server
- "Look only" for the MCP server: AI tools can read, but not change anything

## 0.2.0 - 2026-12-30

**Added**

- MCP server: let Claude Code, Codex, OpenCode and Antigravity see your projects, dev server logs and todos, and start or stop dev servers. Turn it on in AI > MCP servers

## 0.1.0 - 2026-12-30

The first release, for Windows and Linux.

**Added**

- Projects: Git status, dev servers with live logs, Docker, `.env` files and todos in one window, also for folders with several apps
- Git accounts: see your logins, choose one per project, and use SSH keys
- Terminals for AI tools, side by side, with alerts when one needs you
- AI tools: skills, subagents, workflows, memory and a default tool
- Commands: aliases and scripts that work in every shell, including cmd
- SSH servers: save, import and connect
- Your own colors, layout, shortcuts and status bar commands
- Welcome tour and in-app updates
- Install from one line with `irm` on Windows or `curl` on Linux

**Known problem**

- On newer Fedora, the in-app update of the rpm is refused. Install the new file with `sudo dnf install ./<file>.rpm`
