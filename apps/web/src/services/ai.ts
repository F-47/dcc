import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  TAiTool,
  TAiToolId,
  TProjectAi,
  TSkill,
  TSkillDetail,
  TSkillRemoveResult,
  TSkillSyncPlan,
  TSkillUsageReport,
} from "@dcc/shared";
import { api } from "./axios";
import type { TApiEnvelope } from "./types";

const aiKeys = {
  tools: ["ai", "tools"] as const,
  skills: ["ai", "skills"] as const,
  skill: (skillId: string) => ["ai", "skills", skillId] as const,
  usage: ["ai", "usage"] as const,
  project: (projectId: string) => ["ai", "project", projectId] as const,
  projectSkill: (projectId: string, skillId: string) => ["ai", "project", projectId, "skills", skillId] as const,
  projectUsage: (projectId: string) => ["ai", "project", projectId, "usage"] as const,
};

async function get<T>(url: string, params?: Record<string, unknown>) {
  const response = await api.get<TApiEnvelope<T>>(url, { params });
  return response.data.data;
}

export function useGetAiTools() {
  return useQuery({
    queryKey: aiKeys.tools,
    queryFn: () => get<TAiTool[]>("/ai/tools"),
    refetchOnWindowFocus: true,
  });
}

export function useInstallAiTool() {
  return useMutation({
    mutationFn: (id: TAiToolId) => api.post(`/ai/tools/${id}/install`),
  });
}

export function useGetSkills() {
  return useQuery({
    queryKey: aiKeys.skills,
    queryFn: () => get<TSkill[]>("/ai/skills"),
    refetchOnWindowFocus: true,
  });
}

export function useGetSkill(skillId: string | null, projectId?: string) {
  return useQuery({
    queryKey: projectId ? aiKeys.projectSkill(projectId, skillId ?? "") : aiKeys.skill(skillId ?? ""),
    queryFn: () => get<TSkillDetail>(skillUrl(skillId ?? "", projectId)),
    enabled: Boolean(skillId),
    refetchOnWindowFocus: true,
  });
}

function skillUrl(skillId: string, projectId?: string) {
  return projectId ? `/projects/${projectId}/ai/skills/${skillId}` : `/ai/skills/${skillId}`;
}

function skillsUrl(projectId?: string) {
  return projectId ? `/projects/${projectId}/ai/skills` : "/ai/skills";
}

export function useGetSkillSyncPlan(enabled: boolean, projectId?: string) {
  return useQuery({
    queryKey: [...(projectId ? aiKeys.project(projectId) : aiKeys.skills), "sync-plan"],
    queryFn: () => get<TSkillSyncPlan>(`${skillsUrl(projectId)}/sync`),
    enabled,
    staleTime: 0,
  });
}

export function useSyncSkills(projectId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (skillId?: string) => {
      const url = skillId ? `${skillUrl(skillId, projectId)}/sync` : `${skillsUrl(projectId)}/sync`;
      const response = await api.post<TApiEnvelope<TSkillSyncPlan>>(url);
      return response.data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: projectId ? aiKeys.project(projectId) : aiKeys.skills }),
  });
}

export function useOpenSkillFolder(projectId?: string) {
  return useMutation({
    mutationFn: (skillId: string) => api.post(`${skillUrl(skillId, projectId)}/open-folder`),
  });
}

export function useRemoveSkill(projectId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (skillId: string) => {
      const response = await api.delete<TApiEnvelope<TSkillRemoveResult>>(skillUrl(skillId, projectId));
      return response.data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: projectId ? aiKeys.project(projectId) : aiKeys.skills }),
  });
}

export function useGetProjectAi(projectId: string) {
  return useQuery({
    queryKey: aiKeys.project(projectId),
    queryFn: () => get<TProjectAi>(`/projects/${projectId}/ai`),
    enabled: Boolean(projectId),
    refetchOnWindowFocus: true,
  });
}

function usageUrl(projectId?: string) {
  return projectId ? `/projects/${projectId}/ai/usage` : "/ai/skills/usage";
}

function usageKey(projectId?: string) {
  return projectId ? aiKeys.projectUsage(projectId) : aiKeys.usage;
}

export function useGetSkillUsage(projectId?: string) {
  return useQuery({
    queryKey: usageKey(projectId),
    queryFn: () => get<TSkillUsageReport>(usageUrl(projectId)),
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  });
}

export function useRefreshSkillUsage(projectId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => get<TSkillUsageReport>(usageUrl(projectId), { fresh: true }),
    onSuccess: (report) => {
      queryClient.setQueryData(usageKey(projectId), report);
      void queryClient.invalidateQueries({ queryKey: aiKeys.skills });
    },
  });
}
