import { describe, expect, it } from "vitest";
import type { TMcpServer } from "@deveye/shared";
import { groupMcpServers } from "./mcp-server-groups";

function createServer(overrides: Partial<TMcpServer> = {}): TMcpServer {
  return {
    name: "github",
    tool: "claude-code",
    scope: "user",
    transport: "stdio",
    target: "npx github-mcp",
    envNames: [],
    headerNames: [],
    enabled: true,
    configPath: "~/.claude.json",
    ...overrides,
  };
}

describe("groupMcpServers", () => {
  it("returns nothing for no servers", () => {
    expect(groupMcpServers([])).toEqual([]);
  });

  it("merges the same setup across tools into one", () => {
    const claude = createServer();
    const codex = createServer({ tool: "codex", configPath: "~/.codex/config.toml" });

    expect(groupMcpServers([claude, codex])).toEqual([
      {
        name: "github",
        setups: [
          {
            server: claude,
            tools: ["claude-code", "codex"],
            configPaths: ["~/.claude.json", "~/.codex/config.toml"],
          },
        ],
      },
    ]);
  });

  it("keeps different setups of one server apart", () => {
    const enabled = createServer();
    const disabled = createServer({ tool: "codex", enabled: false });

    const [group] = groupMcpServers([enabled, disabled]);

    expect(group.setups.map((setup) => setup.server)).toEqual([enabled, disabled]);
  });

  it("groups by name in first-seen order", () => {
    const servers = [
      createServer({ name: "b" }),
      createServer({ name: "a" }),
      createServer({ name: "b", tool: "codex" }),
    ];

    expect(groupMcpServers(servers).map((group) => group.name)).toEqual(["b", "a"]);
  });
});
