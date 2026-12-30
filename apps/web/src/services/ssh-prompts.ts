import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { SSH_PROMPTS_EVENT, type TSshPrompt, type TSshPromptAnswer } from "@deveye/shared";
import { api } from "./api/axios";
import { createAgentSocket } from "./api/socket";

export function useLiveSshPrompts() {
  const [prompts, setPrompts] = useState<TSshPrompt[]>([]);

  useEffect(() => {
    const socket = createAgentSocket();
    socket.on(SSH_PROMPTS_EVENT, setPrompts);
    socket.on("disconnect", () => setPrompts([]));

    return () => {
      socket.disconnect();
    };
  }, []);

  return prompts;
}

type TAnswerVariables = TSshPromptAnswer & { id: string };

async function answerSshPrompt({ id, answer }: TAnswerVariables) {
  await api.post(`/ssh-prompts/${id}/answer`, { answer });
}

export function useAnswerSshPrompt() {
  return useMutation({ mutationFn: answerSshPrompt });
}

async function cancelSshPrompt(id: string) {
  await api.delete(`/ssh-prompts/${id}`);
}

export function useCancelSshPrompt() {
  return useMutation({ mutationFn: cancelSshPrompt });
}
