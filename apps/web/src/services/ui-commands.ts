import { useMutation } from "@tanstack/react-query";
import type { TRunUiCommandReply, TUiCommand } from "@deveye/shared";
import { useRefreshTerminals } from "./ai/ai-terminals";
import { api } from "./api/axios";
import type { TApiEnvelope } from "./api/types";

type TRunUiCommandVariables = { command: TUiCommand; approve: TUiCommand[] };

async function runUiCommand(
  projectId: string | undefined,
  { command: { id, label, run, folder }, approve }: TRunUiCommandVariables,
) {
  const response = await api.post<TApiEnvelope<TRunUiCommandReply>>(`/ui-commands/${id}/run`, {
    label,
    run,
    folder,
    projectId: projectId ? Number(projectId) : null,
    approve: approve.map(({ label, run, folder }) => ({ label, run, folder })),
  });
  return response.data.data;
}

export function useRunUiCommand(projectId: string | undefined) {
  const refreshTerminals = useRefreshTerminals();

  return useMutation({
    mutationFn: (variables: TRunUiCommandVariables) => runUiCommand(projectId, variables),
    onSuccess: (reply) => (reply.status === "started" ? refreshTerminals() : undefined),
  });
}
