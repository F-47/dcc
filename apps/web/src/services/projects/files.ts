import { queryOptions, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TFileContent, TFileEntry, TFilePaths } from "@deveye/shared";
import { api } from "../api/axios";
import type { TApiEnvelope } from "../api/types";

const fileKeys = {
  folder: (projectId: string, dir: string) => ["projects", projectId, "files", "folder", dir] as const,
  paths: (projectId: string) => ["projects", projectId, "files", "paths"] as const,
  content: (projectId: string, path: string) => ["projects", projectId, "files", "content", path] as const,
  image: (projectId: string, path: string) => ["projects", projectId, "files", "image", path] as const,
};

async function getFolder(projectId: string, dir: string) {
  const response = await api.get<TApiEnvelope<TFileEntry[]>>(`/projects/${projectId}/files`, { params: { dir } });
  return response.data.data;
}

function folderQuery(projectId: string, dir: string) {
  return queryOptions({
    queryKey: fileKeys.folder(projectId, dir),
    queryFn: () => getFolder(projectId, dir),
  });
}

export function useGetFolder(projectId: string, dir: string) {
  return useQuery(folderQuery(projectId, dir));
}

export function usePrefetchFolder(projectId: string) {
  const queryClient = useQueryClient();

  return (dir: string) => void queryClient.prefetchQuery(folderQuery(projectId, dir));
}

async function getFilePaths(projectId: string) {
  const response = await api.get<TApiEnvelope<TFilePaths>>(`/projects/${projectId}/files/paths`);
  return response.data.data;
}

export function useGetFilePaths(projectId: string, enabled: boolean) {
  return useQuery({
    queryKey: fileKeys.paths(projectId),
    queryFn: () => getFilePaths(projectId),
    enabled,
  });
}

async function getFileContent(projectId: string, path: string) {
  const response = await api.get<TApiEnvelope<TFileContent>>(`/projects/${projectId}/files/content`, {
    params: { path },
  });
  return response.data.data;
}

export function useGetFileContent(projectId: string, path: string | null) {
  return useQuery({
    queryKey: fileKeys.content(projectId, path ?? ""),
    queryFn: () => getFileContent(projectId, path!),
    enabled: Boolean(path),
  });
}

async function openFileFolder(projectId: string, path: string) {
  await api.post(`/projects/${projectId}/files/open-folder`, { path });
}

export function useOpenFileFolder(projectId: string) {
  return useMutation({ mutationFn: (path: string) => openFileFolder(projectId, path) });
}

function readAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

async function getImageDataUrl(projectId: string, path: string) {
  const response = await api.get<Blob>(`/projects/${projectId}/files/raw`, { params: { path }, responseType: "blob" });
  return readAsDataUrl(response.data);
}

export function useGetImageUrl(projectId: string, path: string) {
  return useQuery({
    queryKey: fileKeys.image(projectId, path),
    queryFn: () => getImageDataUrl(projectId, path),
  });
}
