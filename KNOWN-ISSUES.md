# Known issues

Things noticed but skipped or left for later. Remove an entry once it is fixed.

## Open

- **Failing Git specs** (noticed 2026-12-07): `apps/agent/src/git/git.commands.spec.ts` and `git.service.spec.ts` have 11 failing tests, already failing on `main`. The specs mock `execFile`, but `GitCommands` now runs Git through `runTool`.
- **Lint errors in Git specs** (noticed 2026-12-07): `pnpm -C apps/agent lint` fails on unnecessary type assertions and an unused `mockedStat` in the same two specs.
- **Agent e2e type errors** (noticed 2026-12-07): `apps/agent/test/app.e2e-spec.ts` imports `INestApplication` and `App` without `import type`, which `verbatimModuleSyntax` rejects.
- **Missing `key` props** (noticed 2026-12-07): oxlint warns `jsx-key` in `apps/web/src/features/projects/open-in-editor-button.tsx` for the JSX inside `menuSections`.
- **Login list can lag for 5s** (noticed 2026-12-07): `GitLoginsService` reuses a finished search for 5 seconds, so a login added outside DCC (for example `gh auth login`) may not show on a refresh right after.
