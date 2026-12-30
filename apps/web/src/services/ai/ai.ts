import {
  queryOptions,
  useMutation,
  usePrefetchQuery,
  useQueries,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import {
  FIXED_SUBAGENT_MODELS,
  type TAiTool,
  type TAiToolId,
  type TAiUsageReport,
  type TProjectAi,
  type TRegistryRepo,
  type TRegistrySkill,
  type TRegistrySource,
  type TSkill,
  type TSkillDetail,
  type TSkillInstall,
  type TSkillInstallResult,
  type TSkillRemoveResult,
  type TSkillSyncPlan,
  type TSkillUsageReport,
  type TSubagent,
  type TSubagentCopy,
  type TSubagentCreate,
  type TSubagentDetail,
  type TSubagentEffortChange,
  type TSubagentLimit,
  type TSubagentLimitTool,
  type TSubagentModelOption,
  type TSubagentRemoveResult,
} from "@deveye/shared";
import { api } from "../api/axios";
import type { TApiEnvelope } from "../api/types";

const aiKeys = {
  tools: ["ai", "tools"] as const,
  toolUsage: (days: number, projectId?: string) =>
    projectId
      ? (["ai", "project", projectId, "tools", "usage", days] as const)
      : (["ai", "tools", "usage", days] as const),
  project: (projectId: string) => ["ai", "project", projectId] as const,
  skills: (projectId?: string) => (projectId ? (["ai", "project", projectId] as const) : (["ai", "skills"] as const)),
  skill: (skillId: string, projectId?: string) =>
    projectId ? (["ai", "project", projectId, "skills", skillId] as const) : (["ai", "skills", skillId] as const),
  skillSyncPlan: (projectId?: string) =>
    projectId ? (["ai", "project", projectId, "sync-plan"] as const) : (["ai", "skills", "sync-plan"] as const),
  skillUsage: (projectId?: string) =>
    projectId ? (["ai", "project", projectId, "usage"] as const) : (["ai", "usage"] as const),
  registry: (query: string) => ["ai", "registry", query] as const,
  registryRepo: (repo: string) => ["ai", "registry", "repo", repo] as const,
  registryLive: (sourceIds: string[]) => ["ai", "registry", "live", ...sourceIds] as const,
  subagents: (projectId?: string) => ["ai", "subagents", projectId ?? "global"] as const,
  subagentLimits: ["ai", "subagent-limits"] as const,
  subagent: (subagentId: string, projectId?: string) => ["ai", "subagents", projectId ?? "global", subagentId] as const,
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
    queryKey: aiKeys.toolUsage(days, projectId),
    queryFn: () => getAiUsage(days, projectId),
    staleTime: 60_000,
    refetchOnWindowFocus: true,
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

async function uninstallAiTool(id: TAiToolId) {
  await api.post(`/ai/tools/${id}/uninstall`);
}

export function useUninstallAiTool() {
  return useMutation({
    mutationFn: uninstallAiTool,
  });
}

async function getSkills() {
  const response = await api.get<TApiEnvelope<TSkill[]>>("/ai/skills");
  return response.data.data;
}

export function useGetSkills() {
  return useQuery({
    queryKey: aiKeys.skills(),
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
    queryKey: aiKeys.skill(skillId ?? "", projectId),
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
    queryKey: aiKeys.skillSyncPlan(projectId),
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
    onSuccess: () => queryClient.invalidateQueries({ queryKey: aiKeys.skills(projectId) }),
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
    onSuccess: () => queryClient.invalidateQueries({ queryKey: aiKeys.skills(projectId) }),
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

function usageUrl(projectId?: string) {
  return projectId ? `/projects/${projectId}/ai/usage` : "/ai/skills/usage";
}

async function getSkillUsage(projectId?: string, fresh = false) {
  const params = fresh ? { fresh: true } : undefined;
  const response = await api.get<TApiEnvelope<TSkillUsageReport>>(usageUrl(projectId), { params });
  return response.data.data;
}

export function useGetSkillUsage(projectId?: string) {
  return useQuery({
    queryKey: aiKeys.skillUsage(projectId),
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
      queryClient.setQueryData(aiKeys.skillUsage(projectId), report);
      void queryClient.invalidateQueries({ queryKey: aiKeys.skills() });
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

// The agent stops an install after 3 minutes, so its own answer always comes first.
const INSTALL_TIMEOUT_MS = 200_000;

async function installSkill(request: TSkillInstall, projectId?: string) {
  const response = await api.post<TApiEnvelope<TSkillInstallResult>>(`${skillsUrl(projectId)}/install`, request, {
    timeout: INSTALL_TIMEOUT_MS,
  });
  return response.data.data;
}

export function useInstallSkill(projectId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (request: TSkillInstall) => installSkill(request, projectId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: aiKeys.skills(projectId) }),
  });
}

function subagentsUrl(projectId?: string) {
  return projectId ? `/projects/${projectId}/ai/subagents` : "/ai/subagents";
}

async function getSubagentModels(tool: TAiToolId) {
  const response = await api.get<TApiEnvelope<TSubagentModelOption[]>>(`/ai/subagent-models/${tool}`);
  return response.data.data;
}

function subagentModelsOptions(tool: TAiToolId) {
  return queryOptions({
    queryKey: ["ai", "subagent-models", tool],
    queryFn: () => getSubagentModels(tool),
    initialData: FIXED_SUBAGENT_MODELS[tool],
    staleTime: 10 * 60_000,
  });
}

export function useGetSubagentModels(tool: TAiToolId) {
  return useQuery(subagentModelsOptions(tool));
}

export function usePrefetchSubagentModels(tool: TAiToolId) {
  usePrefetchQuery(subagentModelsOptions(tool));
}

async function getSubagents(projectId?: string) {
  const response = await api.get<TApiEnvelope<TSubagent[]>>(subagentsUrl(projectId));
  return response.data.data;
}

export function useGetSubagents(projectId?: string) {
  return useQuery({
    queryKey: aiKeys.subagents(projectId),
    queryFn: () => getSubagents(projectId),
    refetchOnWindowFocus: true,
  });
}

async function getSubagent(subagentId: string, projectId?: string) {
  const response = await api.get<TApiEnvelope<TSubagentDetail>>(`${subagentsUrl(projectId)}/${subagentId}`);
  return response.data.data;
}

export function useGetSubagent(subagentId: string, projectId?: string) {
  return useQuery({
    queryKey: aiKeys.subagent(subagentId, projectId),
    queryFn: () => getSubagent(subagentId, projectId),
    enabled: Boolean(subagentId),
  });
}

async function createSubagent(agent: TSubagentCreate, projectId?: string) {
  const response = await api.post<TApiEnvelope<TSubagent>>(subagentsUrl(projectId), agent);
  return response.data.data;
}

export function useCreateSubagent(projectId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (agent: TSubagentCreate) => createSubagent(agent, projectId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: aiKeys.subagents(projectId) }),
  });
}

async function copySubagent(subagentId: string, target: TSubagentCopy, projectId?: string) {
  const response = await api.post<TApiEnvelope<TSubagent>>(`${subagentsUrl(projectId)}/${subagentId}/copies`, target);
  return response.data.data;
}

export function useCopySubagent(subagentId: string, projectId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (target: TSubagentCopy) => copySubagent(subagentId, target, projectId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: aiKeys.subagents(projectId) }),
  });
}

async function setSubagentEffort(subagentId: string, change: TSubagentEffortChange, projectId?: string) {
  const response = await api.put<TApiEnvelope<TSubagentDetail>>(
    `${subagentsUrl(projectId)}/${subagentId}/effort`,
    change,
  );
  return response.data.data;
}

export function useSetSubagentEffort(subagentId: string, projectId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (change: TSubagentEffortChange) => setSubagentEffort(subagentId, change, projectId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: aiKeys.subagents(projectId) }),
  });
}

async function getSubagentLimits() {
  const response = await api.get<TApiEnvelope<TSubagentLimit[]>>("/ai/subagent-limits");
  return response.data.data;
}

export function useGetSubagentLimits() {
  return useQuery({
    queryKey: aiKeys.subagentLimits,
    queryFn: getSubagentLimits,
    refetchOnWindowFocus: true,
  });
}

async function setSubagentLimit({ tool, limit }: { tool: TSubagentLimitTool; limit: number | null }) {
  const response = await api.put<TApiEnvelope<TSubagentLimit>>(`/ai/subagent-limits/${tool}`, { limit });
  return response.data.data;
}

export function useSetSubagentLimit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: setSubagentLimit,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: aiKeys.subagentLimits }),
  });
}

async function removeSubagent(subagentId: string, projectId?: string) {
  const response = await api.delete<TApiEnvelope<TSubagentRemoveResult>>(`${subagentsUrl(projectId)}/${subagentId}`);
  return response.data.data;
}

export function useRemoveSubagent(projectId?: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (subagentId: string) => removeSubagent(subagentId, projectId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: aiKeys.subagents(projectId) }),
  });
}
