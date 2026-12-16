# Known issues

Things noticed but skipped or left for later. Remove an entry once it is fixed.

## Open

- **Some alerts only half tested** (noticed 2026-12-11): "finished" was tested for Claude Code, OpenCode and Antigravity, and "needs you" for Codex. OpenCode's `permission.asked` / `form.created` and Claude Code's permission prompt weren't triggered in a test. Neither were Claude Code's `StopFailure` ("failed") and `is_interrupt` (no "finished" after Esc); only the hook script and `toAlert` were checked for them.
- **Folder alerts can hit the wrong terminal** (noticed 2026-12-11): OpenCode and Antigravity alerts are matched by folder, so two terminals of the same tool in one folder both light up, and a run outside DCC in that folder alerts a DCC terminal too. OpenCode plugins run in a shared service without the terminal's environment. Antigravity was never checked: log `DCC_TERMINAL_ID` from the hook script, as was done for Codex, which sees it when started with `--no-daemon`.
- **Codex and Antigravity alerts break with some home folder names on Windows** (noticed 2026-12-11): their hook runs `cmd.exe /c "<home>\.dcc\dcc-alert-hook.cmd"`, and cmd drops those quotes when the path holds `&`, `(`, `)`, `@` or `^`, so the hook fails. Quoting with `/s ""…""` would fix cmd but breaks when the tool runs the command through PowerShell.
- **Failing Git specs** (noticed 2026-12-07): `apps/agent/src/git/git.commands.spec.ts` and `git.service.spec.ts` have 11 failing tests, already failing on `main`. The specs mock `execFile`, but `GitCommands` now runs Git through `runTool`.
- **Lint errors in Git specs** (noticed 2026-12-07): `pnpm -C apps/agent lint` fails on unnecessary type assertions and an unused `mockedStat` in the same two specs.
- **Agent e2e type errors** (noticed 2026-12-07): `apps/agent/test/app.e2e-spec.ts` imports `INestApplication` and `App` without `import type`, which `verbatimModuleSyntax` rejects.
- **Workflow status goes stale after a run** (noticed 2026-12-08): the Workflows page only refreshes while a run is in progress, and a run's status is fixed once it finishes. A server that crashes later still shows "done" / "ready"; Dev Servers shows the real state.
- **Terminal host keeps old code** (noticed 2026-12-11): terminals run in a separate host process (`pty-host.ts`) that outlives agent restarts on purpose. A change to `pty-host.ts`, `pty-sessions.ts` or `pty-host.protocol.ts` only takes effect once every terminal is closed and the host exits; until then the agent talks to the old host.
- **Creating AI files follows links out of a project** (noticed 2026-12-15): if a project's `.claude`, `.agents` or `.opencode` folder is a symlink to somewhere else, creating a workflow or subagent there writes outside the project. It never overwrites an existing file, and editing a workflow already checks for this.
- **SSH config spec fails on Linux** (noticed 2026-12-15): 5 tests in `apps/agent/src/git-ssh-keys/ssh-account.config.spec.ts` point `HOME` at a temporary folder, but `ssh` on Linux reads the real home folder, so they only pass on Windows. CI skips this file and the two failing Git specs above.
