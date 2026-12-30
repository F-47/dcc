import type { TAiToolId } from "./tools.js";

export type TMcpScope = "user" | "project" | "local" | "account";

export type TMcpTransport = "stdio" | "http" | "sse" | "ws";

export type TMcpServer = {
  name: string;
  tool: TAiToolId;
  scope: TMcpScope;
  transport: TMcpTransport;
  target: string;
  envNames: string[];
  headerNames: string[];
  enabled: boolean;
  configPath: string;
};

export type TMcpAccess = {
  url: string;
  token: string | null;
  connectedTools: TAiToolId[];
};

export type TMcpServers = {
  servers: TMcpServer[];
  unreadableFiles: string[];
};
