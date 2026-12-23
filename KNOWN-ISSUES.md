# Known issues

Things noticed but skipped or left for later. Remove an entry once it is fixed.

## Open

- **Outdated docs** (noticed 2026-12-16): `apps/web/README.md` is still the Vite template. `apps/web/PRODUCT.md` says dev servers aren't built yet, PostgreSQL is planned and commands can't be run. `UPCOMING-FEATURES.md` says terminals are lost when the agent restarts, but they now run in a separate host process.
- **Summaries: weaker read limits in Codex and Antigravity** (noticed 2026-12-17): both are blocked from changing the project. Codex is only told in the prompt not to open `.env`, `.pem` and `.key` files or files outside the project. Antigravity blocks those secret files in the project, but in a test it could still read a file outside it. Claude Code blocks the secret files, and OpenCode blocks them and, in the same test, the outside file.
- **OpenCode summaries stay in its session list** (noticed 2026-12-17): OpenCode 2.2.5 no longer accepts `--archived`, which kept them out of it and made every OpenCode summary fail, so the flag was removed. `opencode session delete <id>` could clean up after each run.
- **`.env` editing limits** (noticed 2026-12-22): saving a value rewrites its line, so a comment after it on the same line (`KEY=1 # note`) is dropped. Values that span several lines can't be edited from DCC. Only `.env` files in the project folder and its detected packages are listed, not ones in other subfolders.
- **Missing-folder warning only on the card and project page** (noticed 2026-12-22): Git, Code, Dev Servers and the other project pages still show their own errors when the folder is gone, and the dashboard's recent projects show no warning.
