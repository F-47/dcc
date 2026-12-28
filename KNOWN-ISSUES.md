# Known issues

Things noticed but skipped or left for later. Remove an entry once it is fixed.

## Open

- **Summaries: weaker read limits in Codex and Antigravity** (noticed 2026-12-17, rechecked 2026-12-24): both are blocked from changing the project. Codex 0.179 is only told in the prompt not to open `.env`, `.pem` and `.key` files or files outside the project: on Windows its permission profiles need the elevated sandbox, which leaves deny permissions behind on the files. Antigravity 1.5.32 blocks those secret files in the project but can read files outside it: `allowNonWorkspaceAccess: false` has no effect, and `toolPermission: "strict"` blocks the project's own files too. Codex 0.180's release notes list no change to this. Check again when either tool changes it.
- **Desktop app on Linux: not tried on a real desktop** (noticed 2026-12-24): tested only in X11 containers. The tray icon itself, Wayland, and the window buttons that replaced the title bar (added 2026-12-28) still need a check by hand.
- **Desktop app: the window can't be dragged while a dialog is open** (noticed 2026-12-28): the dialog's backdrop covers the header. The window buttons still work.
- **Unmaintained Rust packages on Linux** (noticed 2026-12-23): `cargo audit` lists `zbus_names`, `zvariant` and `zvariant_derive` as unmaintained. Tauri's plugins bring them in, and they have no known vulnerability. Check again when Tauri updates.
- **Links to network folders in a project** (noticed 2026-12-25): on Windows, a link in an untrusted repository to a network share could make Windows sign in to that share. The Code page, env files, bookmarks and the `package.json` scan refuse such links (`leadsToNetwork`). The lists of skills, subagents, AI workflows and AI instructions, and the Docker file check, still follow them. Git creates links only when `core.symlinks` is on.
