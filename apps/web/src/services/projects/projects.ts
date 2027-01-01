import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  TAddProjectAppPayload,
  TCreateProjectPayload,
  TGetProject,
  TPaginatedResponse,
  TProjectGroup,
  TProjectScripts,
  TProjectsQuery,
  TUpdateProjectAppPayload,
  TUpdateProjectPayload,
} from "@deveye/shared";
import { api } from "../api/axios";
import type { TApiEnvelope } from "../api/types";

export const projectKeys = {
  all: ["projects"] as const,
  list: (params: TProjectsQuery) => ["projects", params] as const,
  recent: ["projects", "recent"] as const,
  groups: ["projects", "groups"] as const,
  detail: (id: string) => ["projects", id] as const,
  scripts: (id: string) => ["projects", id, "scripts"] as const,
};

async function getProjects(params: TProjectsQuery = {}) {
  const response = await api.get<TApiEnvelope<TPaginatedResponse<TGetProject>>>("/projects", {
    params,
  });

  return response.data.data;
}

export function useGetProjects(params: TProjectsQuery = {}) {
  return useQuery({
    queryKey: projectKeys.list(params),
    queryFn: () => getProjects(params),
    placeholderData: keepPreviousData,
  });
}

async function getProjectGroups() {
  const response = await api.get<TApiEnvelope<TProjectGroup[]>>("/projects/groups");
  return response.data.data;
}

export function useGetProjectGroups() {
  return useQuery({
    queryKey: projectKeys.groups,
    queryFn: getProjectGroups,
  });
}

async function getRecentProjects() {
  const response = await api.get<TApiEnvelope<TGetProject[]>>("/projects/recent");
  return response.data.data;
}

export function useGetRecentProjects() {
  return useQuery({
    queryKey: projectKeys.recent,
    queryFn: getRecentProjects,
  });
}

async function markProjectAsOpened(id: string) {
  const response = await api.post<TApiEnvelope<TGetProject>>(`/projects/${id}/open`);

  return response.data.data;
}

export function useMarkProjectAsOpened(id: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => markProjectAsOpened(id),
    onSuccess: (response) => {
      queryClient.setQueryData(projectKeys.detail(id), response);
      queryClient.invalidateQueries({
        queryKey: projectKeys.recent,
      });
    },
  });
}

async function getProjectById(id: string) {
  const response = await api.get<TApiEnvelope<TGetProject>>(`/projects/${id}`);
  return response.data.data;
}

export function useGetProjectById(id: string) {
  return useQuery({
    queryKey: projectKeys.detail(id),
    queryFn: () => getProjectById(id),
    enabled: Boolean(id),
  });
}

async function scanProject(id: string) {
  const response = await api.post<TApiEnvelope<TGetProject>>(`/projects/${id}/scan`);
  return response.data.data;
}

function useProjectUpdatedByScan(id: string) {
  const queryClient = useQueryClient();

  return (project: TGetProject) => {
    queryClient.setQueryData(projectKeys.detail(id), project);
    queryClient.invalidateQueries({ queryKey: projectKeys.all });
  };
}

export function useScanProject(id: string) {
  const onSuccess = useProjectUpdatedByScan(id);

  return useMutation({ mutationFn: () => scanProject(id), onSuccess });
}

async function addProjectApp(id: string, payload: TAddProjectAppPayload) {
  const response = await api.post<TApiEnvelope<TGetProject>>(`/projects/${id}/apps`, payload);
  return response.data.data;
}

export function useAddProjectApp(id: string) {
  const onSuccess = useProjectUpdatedByScan(id);

  return useMutation({ mutationFn: (payload: TAddProjectAppPayload) => addProjectApp(id, payload), onSuccess });
}

async function updateProjectApp(id: string, payload: TUpdateProjectAppPayload) {
  const response = await api.patch<TApiEnvelope<TGetProject>>(`/projects/${id}/apps`, payload);
  return response.data.data;
}

export function useUpdateProjectApp(id: string) {
  const onSuccess = useProjectUpdatedByScan(id);

  return useMutation({ mutationFn: (payload: TUpdateProjectAppPayload) => updateProjectApp(id, payload), onSuccess });
}

async function getProjectScripts(id: string) {
  const response = await api.get<TApiEnvelope<TProjectScripts>>(`/projects/${id}/scripts`);

  return response.data.data;
}

export function useGetProjectScripts(id: string) {
  return useQuery({
    queryKey: projectKeys.scripts(id),
    queryFn: () => getProjectScripts(id),
    enabled: Boolean(id),
  });
}

async function createProject(project: TCreateProjectPayload) {
  const response = await api.post<TApiEnvelope<TGetProject>>("/projects", project);

  return response.data.data;
}

export function useCreateProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createProject,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: projectKeys.all });
    },
  });
}

async function updateProject(id: string, project: TUpdateProjectPayload) {
  const response = await api.patch<TApiEnvelope<TGetProject>>(`/projects/${id}`, project);

  return response.data.data;
}

export function useUpdateProject(id: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (project: TUpdateProjectPayload) => updateProject(id, project),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: projectKeys.detail(id) });
      queryClient.invalidateQueries({ queryKey: projectKeys.all });
    },
  });
}

async function deleteProject(id: string) {
  const response = await api.delete<TApiEnvelope<null>>(`/projects/${id}`);
  return response.data.data;
}

export function useDeleteProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: deleteProject,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: projectKeys.all });
    },
  });
}

async function openProjectFolder(id: number) {
  await api.post(`/projects/${id}/open-folder`);
}

export function useOpenProjectFolder() {
  return useMutation({ mutationFn: openProjectFolder });
}

export async function selectProjectFolder(signal?: AbortSignal, insideProjectId?: string) {
  const response = await api.post<TApiEnvelope<string | null>>(
    "/projects/select-folder",
    {},
    { timeout: 0, signal, params: { projectId: insideProjectId } },
  );
  return response.data.data;
}
