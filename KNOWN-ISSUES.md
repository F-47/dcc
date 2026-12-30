# Known issues

Things noticed but skipped or left for later. Remove an entry once it is fixed.

## Open

- **Summaries: weaker read limits in Codex and Antigravity** (noticed 2026-12-17, rechecked 2026-12-24): both are blocked from changing the project. Codex 0.179 is only told in the prompt not to open `.env`, `.pem` and `.key` files or files outside the project: on Windows its permission profiles need the elevated sandbox, which leaves deny permissions behind on the files. Antigravity 1.5.32 blocks those secret files in the project but can read files outside it: `allowNonWorkspaceAccess: false` has no effect, and `toolPermission: "strict"` blocks the project's own files too. Codex 0.180's release notes list no change to this. Check again when either tool changes it.
- **Desktop app on Linux: not tried on a real desktop** (noticed 2026-12-24): tested only in X11 containers. The tray icon itself, Wayland, and the window buttons that replaced the title bar (added 2026-12-28) still need a check by hand.
- **Unmaintained Rust packages on Linux** (noticed 2026-12-23): `cargo audit` lists `zbus_names`, `zvariant` and `zvariant_derive` as unmaintained. Tauri's plugins bring them in, and they have no known vulnerability. Check again when Tauri updates.
- **Linux: swapping a folder in `~/.dcc/ui` for a file can crash the agent** (noticed 2026-12-29): Node 26's recursive `fs.watch` throws an uncaught `ENOTDIR` when a file takes a watched folder's name before it notices the removal. It needs a folder and a file with the same name within milliseconds, so only a spec has hit it. Check again when Node updates.
- **Linux: some Git logins are not detected** (noticed 2026-12-30): DevEye reads GitHub CLI, GitLab CLI, Git Credential Manager (GitHub accounts only) and the account lists of JetBrains IDEs there. A login by SSH key, `~/.git-credentials` or the desktop keyring does not show up.
