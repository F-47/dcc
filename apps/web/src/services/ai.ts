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

async function getAiTools() {
  const response = await api.get<TApiEnvelope<TAiTool[]>>("/ai/tools");
  return response.data.data;
}

export function useGetAiTools() {
  return useQuery({
    queryKey: aiKeys.tools,
    queryFn: getAiTools,
    refetchOnWindowFocus: true,
  });
}

async function getAiUsage(days: number, projectId?: string) {
  const url = projectId ? `/projects/${projectId}/ai/tools/usage` : "/ai/tools/usage";
  const response = await api.get<TApiEnvelope<TAiUsageReport>>(url, { params: { days } });
  return response.data.data;
}

export function useGetAiUsage(days: number, projectId?: string) {
  return useQuery({
    queryKey: projectId ? aiKeys.projectToolUsage(projectId, days) : aiKeys.toolUsage(days),
    queryFn: () => getAiUsage(days, projectId),
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  });
}

async function openAiTool(id: TAiToolId) {
  await api.post(`/ai/tools/${id}/open`);
}

export function useOpenAiTool() {
  return useMutation({
    mutationFn: openAiTool,
  });
}

async function installAiTool(id: TAiToolId) {
  await api.post(`/ai/tools/${id}/install`);
}

export function useInstallAiTool() {
  return useMutation({
    mutationFn: installAiTool,
  });
}

async function getSkills() {
  const response = await api.get<TApiEnvelope<TSkill[]>>("/ai/skills");
  return response.data.data;
}

export function useGetSkills() {
  return useQuery({
    queryKey: aiKeys.skills,
    queryFn: getSkills,
    refetchOnWindowFocus: true,
  });
}

async function getSkill(skillId: string, projectId?: string) {
  const response = await api.get<TApiEnvelope<TSkillDetail>>(skillUrl(skillId, projectId));
  return response.data.data;
}

export function useGetSkill(skillId: string | null, projectId?: string) {
  return useQuery({
    queryKey: projectId ? aiKeys.projectSkill(projectId, skillId ?? "") : aiKeys.skill(skillId ?? ""),
    queryFn: () => getSkill(skillId ?? "", projectId),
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

async function getSkillSyncPlan(projectId?: string) {
  const response = await api.get<TApiEnvelope<TSkillSyncPlan>>(`${skillsUrl(projectId)}/sync`);
  return response.data.data;
}

export function useGetSkillSyncPlan(enabled: boolean, projectId?: string) {
  return useQuery({
    queryKey: [...skillsKey(projectId), "sync-plan"],
    queryFn: () => getSkillSyncPlan(projectId),
    enabled,
    staleTime: 0,
  });
}

async function syncSkills(projectId?: string, skillId?: string) {
  const url = skillId ? `${skillUrl(skillId, projectId)}/sync` : `${skillsUrl(projectId)}/sync`;
  const response = await api.post<TApiEnvelope<TSkillSyncPlan>>(url);
  return response.data.data;
}

export function useSyncSkills(projectId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (skillId?: string) => syncSkills(projectId, skillId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: skillsKey(projectId) }),
  });
}

async function openSkillFolder(skillId: string, projectId?: string) {
  await api.post(`${skillUrl(skillId, projectId)}/open-folder`);
}

export function useOpenSkillFolder(projectId?: string) {
  return useMutation({
    mutationFn: (skillId: string) => openSkillFolder(skillId, projectId),
  });
}

async function removeSkill(skillId: string, projectId?: string) {
  const response = await api.delete<TApiEnvelope<TSkillRemoveResult>>(skillUrl(skillId, projectId));
  return response.data.data;
}

export function useRemoveSkill(projectId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (skillId: string) => removeSkill(skillId, projectId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: skillsKey(projectId) }),
  });
}

async function getProjectAi(projectId: string) {
  const response = await api.get<TApiEnvelope<TProjectAi>>(`/projects/${projectId}/ai`);
  return response.data.data;
}

export function useGetProjectAi(projectId: string) {
  return useQuery({
    queryKey: aiKeys.project(projectId),
    queryFn: () => getProjectAi(projectId),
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

async function getSkillUsage(projectId?: string, fresh = false) {
  const params = fresh ? { fresh: true } : undefined;
  const response = await api.get<TApiEnvelope<TSkillUsageReport>>(usageUrl(projectId), { params });
  return response.data.data;
}

export function useGetSkillUsage(projectId?: string) {
  return useQuery({
    queryKey: usageKey(projectId),
    queryFn: () => getSkillUsage(projectId),
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  });
}

export function useRefreshSkillUsage(projectId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => getSkillUsage(projectId, true),
    onSuccess: (report) => {
      queryClient.setQueryData(usageKey(projectId), report);
      void queryClient.invalidateQueries({ queryKey: aiKeys.skills });
    },
  });
}

async function searchSkillRegistry(query: string) {
  const response = await api.get<TApiEnvelope<TRegistrySkill[]>>("/ai/skills/registry", { params: { q: query } });
  return response.data.data;
}

export function useSearchSkillRegistry(query: string) {
  return useQuery({
    queryKey: aiKeys.registry(query),
    queryFn: () => searchSkillRegistry(query),
    enabled: query.length >= 2,
    staleTime: 5 * 60_000,
  });
}

const REGISTRY_REPO_STALE_MS = 10 * 60_000;

async function getRegistryRepo(repo: string) {
  const response = await api.get<TApiEnvelope<TRegistryRepo>>("/ai/skills/registry/repo", { params: { repo } });
  return response.data.data;
}

export function useLiveRegistrySources(skills: TRegistrySkill[]) {
  const queryClient = useQueryClient();

  const checkRepo = (repo: string) =>
    queryClient.fetchQuery({
      queryKey: aiKeys.registryRepo(repo),
      queryFn: () => getRegistryRepo(repo),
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

async function installSkill(request: TSkillInstall, projectId?: string) {
  const response = await api.post<TApiEnvelope<TSkillInstallResult>>(`${skillsUrl(projectId)}/install`, request);
  return response.data.data;
}

export function useInstallSkill(projectId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: TSkillInstall) => installSkill(request, projectId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: skillsKey(projectId) }),
  });
}

function agentsUrl(projectId?: string) {
  return projectId ? `/projects/${projectId}/ai/agents` : "/ai/agents";
}

async function getAgentModels() {
  const response = await api.get<TApiEnvelope<TAgentModels>>("/ai/agent-models");
  return response.data.data;
}

export function useGetAgentModels() {
  return useQuery({
    queryKey: aiKeys.agentModels,
    queryFn: getAgentModels,
    staleTime: 10 * 60_000,
  });
}

async function getAgents(projectId?: string) {
  const response = await api.get<TApiEnvelope<TSubagent[]>>(agentsUrl(projectId));
  return response.data.data;
}

export function useGetAgents(projectId?: string) {
  return useQuery({
    queryKey: aiKeys.agents(projectId),
    queryFn: () => getAgents(projectId),
    refetchOnWindowFocus: true,
  });
}

async function getAgent(agentId: string, projectId?: string) {
  const response = await api.get<TApiEnvelope<TSubagentDetail>>(`${agentsUrl(projectId)}/${agentId}`);
  return response.data.data;
}

export function useGetAgent(agentId: string, projectId?: string) {
  return useQuery({
    queryKey: aiKeys.agent(agentId, projectId),
    queryFn: () => getAgent(agentId, projectId),
    enabled: Boolean(agentId),
  });
}

async function createAgent(agent: TSubagentCreate, projectId?: string) {
  const response = await api.post<TApiEnvelope<TSubagent>>(agentsUrl(projectId), agent);
  return response.data.data;
}

export function useCreateAgent(projectId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (agent: TSubagentCreate) => createAgent(agent, projectId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: aiKeys.agents(projectId) }),
  });
}

async function copyAgent(agentId: string, target: TSubagentCopy, projectId?: string) {
  const response = await api.post<TApiEnvelope<TSubagent>>(`${agentsUrl(projectId)}/${agentId}/copies`, target);
  return response.data.data;
}

export function useCopyAgent(agentId: string, projectId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (target: TSubagentCopy) => copyAgent(agentId, target, projectId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: aiKeys.agents(projectId) }),
  });
}

async function removeAgent(agentId: string, projectId?: string) {
  const response = await api.delete<TApiEnvelope<TSubagentRemoveResult>>(`${agentsUrl(projectId)}/${agentId}`);
  return response.data.data;
}

export function useRemoveAgent(projectId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (agentId: string) => removeAgent(agentId, projectId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: aiKeys.agents(projectId) }),
  });
}
