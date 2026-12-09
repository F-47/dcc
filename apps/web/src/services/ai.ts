import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  TAgentModels,
  TAiTool,
  TAiToolId,
  TAiUsageReport,
  TProjectAi,
  TRegistryRepo,
  TRegistrySkill,
  TRegistrySource,
  TSkill,
  TSkillDetail,
  TSkillInstall,
  TSkillInstallResult,
  TSkillRemoveResult,
  TSkillSyncPlan,
  TSkillUsageReport,
  TSubagent,
  TSubagentCopy,
  TSubagentCreate,
  TSubagentDetail,
  TSubagentRemoveResult,
} from "@dcc/shared";
import { api } from "./axios";
import type { TApiEnvelope } from "./types";

const aiKeys = {
  tools: ["ai", "tools"] as const,
  toolUsage: (days: number) => ["ai", "tools", "usage", days] as const,
  skills: ["ai", "skills"] as const,
  skill: (skillId: string) => ["ai", "skills", skillId] as const,
  usage: ["ai", "usage"] as const,
  registry: (query: string) => ["ai", "registry", query] as const,
  registryRepo: (repo: string) => ["ai", "registry", "repo", repo] as const,
  registryLive: (sourceIds: string[]) => ["ai", "registry", "live", ...sourceIds] as const,
  project: (projectId: string) => ["ai", "project", projectId] as const,
  projectSkill: (projectId: string, skillId: string) => ["ai", "project", projectId, "skills", skillId] as const,
  projectUsage: (projectId: string) => ["ai", "project", projectId, "usage"] as const,
  agents: (projectId?: string) => ["ai", "agents", projectId ?? "global"] as const,
  agentModels: ["ai", "agent-models"] as const,
  agent: (agentId: string, projectId?: string) => ["ai", "agents", projectId ?? "global", agentId] as const,
  projectToolUsage: (projectId: string, days: number) => ["ai", "project", projectId, "tools", "usage", days] as const,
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

export function useGetAiUsage(days: number, projectId?: string) {
  return useQuery({
    queryKey: projectId ? aiKeys.projectToolUsage(projectId, days) : aiKeys.toolUsage(days),
    queryFn: () =>
      get<TAiUsageReport>(projectId ? `/projects/${projectId}/ai/tools/usage` : "/ai/tools/usage", { days }),
    staleTime: 60_000,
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
    queryKey: [...skillsKey(projectId), "sync-plan"],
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
    onSuccess: () => queryClient.invalidateQueries({ queryKey: skillsKey(projectId) }),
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
    onSuccess: () => queryClient.invalidateQueries({ queryKey: skillsKey(projectId) }),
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

function skillsKey(projectId?: string) {
  return projectId ? aiKeys.project(projectId) : aiKeys.skills;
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

export function useSearchSkillRegistry(query: string) {
  return useQuery({
    queryKey: aiKeys.registry(query),
    queryFn: () => get<TRegistrySkill[]>("/ai/skills/registry", { q: query }),
    enabled: query.length >= 2,
    staleTime: 5 * 60_000,
  });
}

const REGISTRY_REPO_STALE_MS = 10 * 60_000;

export function useLiveRegistrySources(skills: TRegistrySkill[]) {
  const queryClient = useQueryClient();

  const checkRepo = (repo: string) =>
    queryClient.fetchQuery({
      queryKey: aiKeys.registryRepo(repo),
      queryFn: () => get<TRegistryRepo>("/ai/skills/registry/repo", { repo }),
      staleTime: REGISTRY_REPO_STALE_MS,
    });

  return useQueries({
    queries: skills.map((skill) => ({
      queryKey: aiKeys.registryLive(skill.sources.map((source) => source.id)),
      queryFn: () => findLiveSource(skill, checkRepo),
      staleTime: REGISTRY_REPO_STALE_MS,
    })),
  });
}

async function findLiveSource(
  skill: TRegistrySkill,
  checkRepo: (repo: string) => Promise<TRegistryRepo>,
): Promise<TRegistrySource | null> {
  for (const source of skill.sources) {
    const { skills } = await checkRepo(source.source);
    const live = !skills || skills.includes(source.skillId.toLowerCase()) || skills.includes(skill.name.toLowerCase());

    if (live) return source;
  }

  return null;
}

export function useInstallSkill(projectId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (request: TSkillInstall) => {
      const response = await api.post<TApiEnvelope<TSkillInstallResult>>(`${skillsUrl(projectId)}/install`, request);
      return response.data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: skillsKey(projectId) }),
  });
}

function agentsUrl(projectId?: string) {
  return projectId ? `/projects/${projectId}/ai/agents` : "/ai/agents";
}

export function useGetAgentModels() {
  return useQuery({
    queryKey: aiKeys.agentModels,
    queryFn: () => get<TAgentModels>("/ai/agent-models"),
    staleTime: 10 * 60_000,
  });
}

export function useGetAgents(projectId?: string) {
  return useQuery({
    queryKey: aiKeys.agents(projectId),
    queryFn: () => get<TSubagent[]>(agentsUrl(projectId)),
    refetchOnWindowFocus: true,
  });
}

export function useGetAgent(agentId: string, projectId?: string) {
  return useQuery({
    queryKey: aiKeys.agent(agentId, projectId),
    queryFn: () => get<TSubagentDetail>(`${agentsUrl(projectId)}/${agentId}`),
    enabled: Boolean(agentId),
  });
}

export function useCreateAgent(projectId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (agent: TSubagentCreate) => {
      const response = await api.post<TApiEnvelope<TSubagent>>(agentsUrl(projectId), agent);
      return response.data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: aiKeys.agents(projectId) }),
  });
}

export function useCopyAgent(agentId: string, projectId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (target: TSubagentCopy) => {
      const response = await api.post<TApiEnvelope<TSubagent>>(`${agentsUrl(projectId)}/${agentId}/copies`, target);
      return response.data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: aiKeys.agents(projectId) }),
  });
}

export function useRemoveAgent(projectId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (agentId: string) => {
      const response = await api.delete<TApiEnvelope<TSubagentRemoveResult>>(`${agentsUrl(projectId)}/${agentId}`);
      return response.data.data;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: aiKeys.agents(projectId) }),
  });
}
