import type { TAiToolId } from "@deveye/shared";

type TSetup = { hint: string; text: string };

export function deveyeMcpSetup(tool: TAiToolId, url: string, token: string): TSetup {
  const headers = { Authorization: `Bearer ${token}` };

  switch (tool) {
    case "claude-code":
      return {
        hint: "Run this once in a terminal:",
        text: `claude mcp add --transport http --scope user deveye ${url} --header "Authorization: Bearer ${token}"`,
      };
    case "codex":
      return {
        hint: "Add this to ~/.codex/config.toml:",
        text: `[mcp_servers.deveye]\nurl = "${url}"\nhttp_headers = { Authorization = "Bearer ${token}" }`,
      };
    case "opencode":
      return {
        hint: "Add this to ~/.config/opencode/opencode.json:",
        text: JSON.stringify({ mcp: { deveye: { type: "remote", url, headers } } }, null, 2),
      };
    case "antigravity":
      return {
        hint: "Add this to ~/.gemini/config/mcp_config.json:",
        text: JSON.stringify({ mcpServers: { deveye: { serverUrl: url, headers } } }, null, 2),
      };
  }
}
