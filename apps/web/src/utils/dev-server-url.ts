import type { TDevServer } from "@deveye/shared";

export function devServerLogsUrl(server: Pick<TDevServer, "id" | "projectId">) {
  return server.projectId === null
    ? `/dev-servers/${server.id}/logs`
    : `/projects/${server.projectId}/dev-servers/${server.id}/logs`;
}
