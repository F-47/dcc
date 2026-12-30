import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  TEditorSettings,
  TOpenFileInEditorPayload,
  TOpenInEditorPayload,
  TProjectEditors,
  TProjectWebLinks,
  TSetDefaultEditorPayload,
} from "@deveye/shared";
import { api } from "../api/axios";
import type { TApiEnvelope } from "../api/types";
import { projectKeys } from "./projects";

const editorKeys = {
  settings: ["editors"] as const,
  project: (projectId: string) => ["projects", projectId, "editors"] as const,
  webLinks: (projectId: string) => ["projects", projectId, "web-links"] as const,
};

async function getEditorSettings() {
  const response = await api.get<TApiEnvelope<TEditorSettings>>("/editors");
  return response.data.data;
}

export function useGetEditorSettings() {
  return useQuery({ queryKey: editorKeys.settings, queryFn: getEditorSettings });
}

async function setDefaultEditor(payload: TSetDefaultEditorPayload) {
  const response = await api.put<TApiEnvelope<TEditorSettings>>("/editors/default", payload);
  return response.data.data;
}

export function useSetDefaultEditor() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: setDefaultEditor,
    onSuccess: (settings) => {
      queryClient.setQueryData(editorKeys.settings, settings);
      queryClient.invalidateQueries({
        predicate: ({ queryKey }) => queryKey[0] === "projects" && queryKey[2] === "editors",
      });
    },
  });
}

async function getProjectEditors(projectId: string) {
  const response = await api.get<TApiEnvelope<TProjectEditors>>(`/projects/${projectId}/editors`);
  return response.data.data;
}

export function useGetProjectEditors(projectId: string) {
  return useQuery({
    queryKey: editorKeys.project(projectId),
    queryFn: () => getProjectEditors(projectId),
    enabled: Boolean(projectId),
    staleTime: 5 * 60_000,
  });
}

async function openInEditor(projectId: string, payload: TOpenInEditorPayload) {
  const response = await api.post<TApiEnvelope<TProjectEditors>>(`/projects/${projectId}/editors/open`, payload);
  return response.data.data;
}

export function useOpenInEditor(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: TOpenInEditorPayload) => openInEditor(projectId, payload),
    onSuccess: (editors) => {
      queryClient.setQueryData(editorKeys.project(projectId), editors);
      queryClient.invalidateQueries({ queryKey: projectKeys.recent });
    },
  });
}

async function openInTerminal(projectId: string) {
  await api.post(`/projects/${projectId}/editors/terminal`);
}

export function useOpenInTerminal(projectId: string) {
  return useMutation({
    mutationFn: () => openInTerminal(projectId),
  });
}

async function openFileInEditor(projectId: string, payload: TOpenFileInEditorPayload) {
  await api.post(`/projects/${projectId}/editors/open-file`, payload);
}

export function useOpenFileInEditor(projectId: string) {
  return useMutation({
    mutationFn: (payload: TOpenFileInEditorPayload) => openFileInEditor(projectId, payload),
  });
}

async function getProjectWebLinks(projectId: string) {
  const response = await api.get<TApiEnvelope<TProjectWebLinks | null>>(`/projects/${projectId}/editors/web-links`);
  return response.data.data;
}

export function useGetProjectWebLinks(projectId: string) {
  return useQuery({
    queryKey: editorKeys.webLinks(projectId),
    queryFn: () => getProjectWebLinks(projectId),
    enabled: Boolean(projectId),
  });
}
