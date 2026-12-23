# Known issues

Things noticed but skipped or left for later. Remove an entry once it is fixed.

## Open

- **Summaries: weaker read limits in Codex and Antigravity** (noticed 2026-12-17, rechecked 2026-12-23): both are blocked from changing the project. Codex 0.179 is only told in the prompt not to open `.env`, `.pem` and `.key` files or files outside the project: on Windows its permission profiles need the elevated sandbox, which leaves deny permissions behind on the files. Antigravity 1.5.32 blocks those secret files in the project but can read files outside it: `allowNonWorkspaceAccess: false` has no effect, and `toolPermission: "strict"` blocks the project's own files too. Check again when either tool changes this.
