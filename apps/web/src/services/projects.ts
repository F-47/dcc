import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  TCreateProjectPayload,
  TGetProject,
  TPaginatedResponse,
  TPaginationQuery,
  TProjectScripts,
  TUpdateProjectPayload,
} from "@dcc/shared";
import { api } from "./axios";
import type { TApiEnvelope } from "./types";

export async function getProjects(params: TPaginationQuery = {}) {
  const response = await api.get<TApiEnvelope<TPaginatedResponse<TGetProject>>>("/projects", {
    params,
  });

  return response.data.data;
}

export function useGetProjects(params: TPaginationQuery = {}) {
  return useQuery({
    queryKey: ["projects", params],
    queryFn: () => getProjects(params),
    placeholderData: keepPreviousData,
  });
}

export async function getRecentProjects() {
  const response = await api.get<TApiEnvelope<TGetProject[]>>("/projects/recent");
  return response.data.data;
}

export function useGetRecentProjects() {
  return useQuery({
    queryKey: ["projects", "recent"],
    queryFn: getRecentProjects,
  });
}

export async function markProjectAsOpened(id: string) {
  const response = await api.post<TApiEnvelope<TGetProject>>(`/projects/${id}/open`);

  return response.data.data;
}

export function useMarkProjectAsOpened(id: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => markProjectAsOpened(id),
    onSuccess: (response) => {
      queryClient.setQueryData(["projects", id], response);
      queryClient.invalidateQueries({
        queryKey: ["projects", "recent"],
      });
    },
  });
}

export async function getProjectById(id: string) {
  const response = await api.get<TApiEnvelope<TGetProject>>(`/projects/${id}`);
  return response.data.data;
}

export function useGetProjectById(id: string) {
  return useQuery({
    queryKey: ["projects", id],
    queryFn: () => getProjectById(id),
    enabled: Boolean(id),
  });
}

export async function getProjectScripts(id: string) {
  const response = await api.get<TApiEnvelope<TProjectScripts>>(`/projects/${id}/scripts`);

  return response.data.data;
}

export function useGetProjectScripts(id: string) {
  return useQuery({
    queryKey: ["projects", id, "scripts"],
    queryFn: () => getProjectScripts(id),
    enabled: Boolean(id),
  });
}

export async function createProject(project: TCreateProjectPayload) {
  const response = await api.post<TApiEnvelope<TGetProject>>("/projects", project);

  return response.data.data;
}

export function useCreateProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createProject,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });
}

export async function updateProject(id: string, project: TUpdateProjectPayload) {
  const response = await api.patch<TApiEnvelope<TGetProject>>(`/projects/${id}`, project);

  return response.data.data;
}

export function useUpdateProject(id: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (project: TUpdateProjectPayload) => updateProject(id, project),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projects", id] });
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });
}

export async function deleteProject(id: string) {
  const response = await api.delete<TApiEnvelope<null>>(`/projects/${id}`);
  return response.data.data;
}

export function useDeleteProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteProject,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });
}

export async function selectProjectFolder(signal: AbortSignal) {
  const response = await api.post<TApiEnvelope<string | null>>("/projects/select-folder", {}, { timeout: 0, signal });
  return response.data.data;
}
