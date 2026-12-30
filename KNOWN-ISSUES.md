# Known issues

Things noticed but skipped or left for later. Remove an entry once it is fixed.

## Open

- **Summaries: weaker read limits in Codex and Antigravity** (noticed 2026-12-17, rechecked 2026-12-24): both are blocked from changing the project. Codex 0.179 is only told in the prompt not to open `.env`, `.pem` and `.key` files or files outside the project: on Windows its permission profiles need the elevated sandbox, which leaves deny permissions behind on the files. Antigravity 1.5.32 blocks those secret files in the project but can read files outside it: `allowNonWorkspaceAccess: false` has no effect, and `toolPermission: "strict"` blocks the project's own files too. Codex 0.180's release notes list no change to this. Check again when either tool changes it.
- **Desktop app on Linux: not tried on a real desktop** (noticed 2026-12-24): tested only in X11 containers. The tray icon itself, Wayland, and the window buttons that replaced the title bar (added 2026-12-28) still need a check by hand.
- **Unmaintained Rust packages on Linux** (noticed 2026-12-23, rechecked 2026-12-30): `cargo audit` lists `zbus_names`, `zvariant` and `zvariant_derive` as unmaintained. Tauri's plugins bring them in, and they have no known vulnerability. Check again when Tauri updates.
- **Linux: some Git logins are not detected** (noticed 2026-12-30): DevEye reads GitHub CLI, GitLab CLI, Git Credential Manager (GitHub accounts only), the account lists of JetBrains IDEs and Git's own credentials file there. A login by SSH key or in the desktop keyring does not show up: an SSH key doesn't say which account it belongs to, and the keyring tools print the password with the name.
- **Checking the Git connection trusts the project's own settings** (noticed 2026-12-30): the check runs the SSH command and login helper set in the project's `.git/config`, because DevEye sets the account there itself. A clone can't bring that file, but a downloaded folder can. It only runs when the user asks for the check.
- **Local Git filters are ignored in the changes list** (noticed 2026-12-30): a project can name any program as a filter, so only Git LFS (without extensions of the project's own) and git-crypt run. Files that use another filter set up in the project itself can show as changed.
- **Newer Fedora refuses the in-app update of the rpm** (noticed 2026-12-30): the updater runs `rpm -U`, which rejects packages without an rpm signature there, and ours have none. `sudo dnf install ./<file>.rpm` works. Fixing it needs a GPG key for signing the rpm.
