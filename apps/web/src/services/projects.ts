import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TCreateProjectPayload, TGetProject, TUpdateProjectPayload } from "@ddc/shared";
import { api } from "./axios";
import type { TApiEnvelope } from "./types";

export async function getProjects() {
  const response = await api.get<TApiEnvelope<TGetProject[]>>("/projects");
  return response.data;
}

export function useGetProjects() {
  return useQuery({
    queryKey: ["projects"],
    queryFn: getProjects,
  });
}

export async function getProjectById(id: string) {
  const response = await api.get<TApiEnvelope<TGetProject>>(`/projects/${id}`);
  return response.data;
}

export function useGetProjectById(id: string) {
  return useQuery({
    queryKey: ["projects", id],
    queryFn: () => getProjectById(id),
    enabled: Boolean(id),
  });
}

export async function createProject(project: TCreateProjectPayload) {
  const response = await api.post<TApiEnvelope<TGetProject>>("/projects", project);
  return response.data;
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
  return response.data;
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
  return response.data;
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
