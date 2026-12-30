# Glossary

Domain terms used in the code. Use these names in code, docs and reviews.

## AI terminals

- **Alert**: a terminal's call for attention: "needs you" (`waiting`), "finished" (`done`) or "failed". `TerminalAlertsService` keeps at most one per terminal and clears it on real user input, when the terminal is shown, or when it exits.
- **Hook event**: the shared event format that every AI tool's hook sends to the agent, modelled on Claude Code's hook input (`hook_event_name`, `notification_type`, `tool_name`, `is_interrupt`, `message`). Each tool translates its own events into it: Codex natively, OpenCode in its plugin, Antigravity through the hook script. `toAlert` turns a hook event into an alert.
- **Alert tool**: one AI tool's adapter in `apps/agent/src/agent-terminals/alerts/`. It owns that tool's config files, install, remove, whether its alerts are on, its launch arguments, whether it matches by folder, and the notes the web shows for it.
- **Folder alert**: an alert matched to a terminal by tool and folder, for tools whose hooks can't see the terminal's environment (OpenCode, Antigravity). It authenticates with the folder token in `~/.deveye/alert-endpoint.json`.
