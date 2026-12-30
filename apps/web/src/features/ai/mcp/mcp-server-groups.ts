import type { TAiToolId, TMcpServer } from "@deveye/shared";

export type TMcpSetup = {
  server: TMcpServer;
  tools: TAiToolId[];
  configPaths: string[];
};

export type TMcpServerGroup = {
  name: string;
  setups: TMcpSetup[];
};

function setupKey(server: TMcpServer) {
  return JSON.stringify([
    server.scope,
    server.transport,
    server.target,
    server.enabled,
    server.envNames,
    server.headerNames,
  ]);
}

export function groupMcpServers(servers: TMcpServer[]): TMcpServerGroup[] {
  const groups = new Map<string, Map<string, TMcpSetup>>();

  for (const server of servers) {
    const setups = groups.get(server.name) ?? new Map<string, TMcpSetup>();
    const key = setupKey(server);
    const setup = setups.get(key);

    if (setup) {
      if (!setup.tools.includes(server.tool)) setup.tools.push(server.tool);
      setup.configPaths.push(server.configPath);
    } else {
      setups.set(key, { server, tools: [server.tool], configPaths: [server.configPath] });
    }

    groups.set(server.name, setups);
  }

  return [...groups].map(([name, setups]) => ({ name, setups: [...setups.values()] }));
}
