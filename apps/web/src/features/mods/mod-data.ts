import type { TDockerOverview, TModData } from "@deveye/shared";
import { api } from "@/services/api/axios";
import type { TApiEnvelope } from "@/services/api/types";

async function read<T>(path: string): Promise<T> {
  return (await api.get<TApiEnvelope<T>>(path)).data.data;
}

const itemsOf = async (path: string) => (await read<{ items: unknown[] }>(path)).items;

const READERS: Record<TModData, (projectId: number) => Promise<unknown>> = {
  projects: () => itemsOf("/projects?limit=100"),
  "recent-projects": () => read("/projects/recent"),
  "dev-servers": () => read("/dev-servers"),
  stats: () => read("/stats"),
  "git-status": (id) => read(`/projects/${id}/git/status`),
  "git-commits": (id) => itemsOf(`/projects/${id}/git/commits?limit=20`),
  todos: (id) => read(`/projects/${id}/todos`),
  docker: async (id) => {
    const { engine, services } = await read<TDockerOverview>(`/projects/${id}/docker`);
    // A connection address can hold a password.
    return { engine, services: services.map((service) => ({ ...service, connectionUrl: undefined })) };
  },
};

const NEEDS_PROJECT: TModData[] = ["git-status", "git-commits", "todos", "docker"];

export function readModData(name: unknown, options: unknown, allowed: TModData[]): Promise<unknown> {
  const data = allowed.find((other) => other === name);
  if (!data) throw new Error(`Add "${String(name)}" to "reads" in mod.json first.`);

  const { projectId } = (options ?? {}) as { projectId?: unknown };
  if (NEEDS_PROJECT.includes(data) && !Number.isSafeInteger(projectId)) {
    throw new Error(`"${data}" needs a projectId, like deveye.get("${data}", { projectId: 3 }).`);
  }

  return READERS[data](projectId as number);
}

const storageKey = (modId: string) => `deveye.mod.${modId}`;

export function loadModValue(modId: string): unknown {
  return JSON.parse(localStorage.getItem(storageKey(modId)) ?? "null");
}

export function saveModValue(modId: string, value: unknown) {
  const text = JSON.stringify(value ?? null);
  if (text.length > 100_000) throw new Error("A mod can keep up to 100 KB.");
  localStorage.setItem(storageKey(modId), text);
}

export function forgetModValue(modId: string) {
  localStorage.removeItem(storageKey(modId));
}
