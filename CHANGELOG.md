# Changelog

What changed in each release of DevEye, newest first. Installers are on the [releases page](https://github.com/F-47/deveye/releases).

## Unreleased

**Fixed**

- Updating or removing the Windows app no longer leaves old files behind

**Removed**

- Moving data from before 0.5.0. Coming from an older version? Install 0.5.0 and open it once first

## 0.5.0 - 2026-12-30

The app is now called DevEye, with a new look and a public website.

**Added**

- Commands page: aliases and scripts together, with import of the ones you already have
- Aliases in cmd, and a switch for each shell
- Projects with several apps or Dockerfiles in subfolders
- Git accounts from JetBrains IDEs and Git's own credentials file, without showing passwords or tokens
- A welcome tour step to choose the default AI tool
- The website, [deveye.vercel.app](https://deveye.vercel.app)

**Changed**

- New name everywhere. The first start moves your data to `~/.deveye` and your SSH keys to `~/.ssh/deveye`
- The installer replaces the app under its old name
- Navy and sky blue theme, and a new eye logo
- A clearer status bar

**Fixed**

- The desktop app no longer offers Disconnect, which locked people out
- Installing a skill no longer fails after 15 seconds
- Saving a `.env` value can't leave the file half written

**Security**

- Git status, diffs, history, skill installs and OpenCode summaries no longer run programs that a project chose
- Packages with known vulnerabilities are updated

**Known problem**

- On newer Fedora, the in-app update of the rpm is refused. Install the new file with `sudo dnf install ./<file>.rpm`

## 0.4.0 - 2026-12-29

**Added**

- Aliases page: write an alias once and use it in every shell

## 0.3.1 - 2026-12-28

**Added**

- MIT license, contributing guide, security policy and third-party licenses

**Fixed**

- Live connections close when a session ends
- Files are saved safely, and unreadable ones are never overwritten

## 0.3.0 - 2026-12-28

**Added**

- In-app updates
- Welcome tour
- Two terminals side by side
- Your own keyboard shortcuts and status bar commands
- Change colors, sidebars and the status bar from a file, save looks, or ask an AI tool to do it

**Changed**

- The header actions moved to a status bar, and the desktop window has its own buttons

**Fixed**

- Copy, paste and the working status in terminals

## 0.2.0 - 2026-12-28

**Added**

- SSH servers: save them, import them from the SSH config, and connect
- Settings page with the default AI tool, editor and theme
- Effort of a subagent, and a limit on how many run at once

## 0.1.0 - 2026-12-28

First release, for Windows and Linux.
