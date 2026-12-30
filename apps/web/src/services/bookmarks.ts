import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { TBookmark, TCreateBookmarkPayload, TRecentBookmarks, TUpdateBookmarkPayload } from "@deveye/shared";
import { api } from "./api/axios";
import type { TApiEnvelope } from "./api/types";

const bookmarkKeys = {
  all: ["bookmarks"] as const,
  recent: (limit: number) => ["bookmarks", "recent", limit] as const,
  byProject: (projectId: string) => ["bookmarks", "project", projectId] as const,
};

async function getRecentBookmarks(limit: number) {
  const response = await api.get<TApiEnvelope<TRecentBookmarks>>("/bookmarks", { params: { limit } });
  return response.data.data;
}

export function useGetRecentBookmarks(limit: number) {
  return useQuery({
    queryKey: bookmarkKeys.recent(limit),
    queryFn: () => getRecentBookmarks(limit),
    placeholderData: keepPreviousData,
  });
}

async function getProjectBookmarks(projectId: string) {
  const response = await api.get<TApiEnvelope<TBookmark[]>>(`/projects/${projectId}/bookmarks`);
  return response.data.data;
}

export function useGetProjectBookmarks(projectId: string) {
  return useQuery({
    queryKey: bookmarkKeys.byProject(projectId),
    queryFn: () => getProjectBookmarks(projectId),
    enabled: Boolean(projectId),
  });
}

function useInvalidateBookmarks() {
  const queryClient = useQueryClient();

  return () => queryClient.invalidateQueries({ queryKey: bookmarkKeys.all });
}

async function createBookmark(projectId: string, data: TCreateBookmarkPayload) {
  const response = await api.post<TApiEnvelope<TBookmark>>(`/projects/${projectId}/bookmarks`, data);
  return response.data.data;
}

export function useCreateBookmark(projectId: string) {
  const invalidate = useInvalidateBookmarks();

  return useMutation({
    mutationFn: (data: TCreateBookmarkPayload) => createBookmark(projectId, data),
    onSuccess: invalidate,
  });
}

async function updateBookmark(projectId: number, bookmarkId: number, data: TUpdateBookmarkPayload) {
  const response = await api.patch<TApiEnvelope<TBookmark>>(`/projects/${projectId}/bookmarks/${bookmarkId}`, data);
  return response.data.data;
}

export function useUpdateBookmark() {
  const invalidate = useInvalidateBookmarks();

  return useMutation({
    mutationFn: ({ bookmark, note }: { bookmark: TBookmark; note: string }) =>
      updateBookmark(bookmark.projectId, bookmark.id, { note }),
    onSuccess: invalidate,
  });
}

async function deleteBookmark(bookmark: TBookmark) {
  await api.delete(`/projects/${bookmark.projectId}/bookmarks/${bookmark.id}`);
}

export function useDeleteBookmark() {
  const invalidate = useInvalidateBookmarks();

  return useMutation({
    mutationFn: deleteBookmark,
    onSuccess: invalidate,
  });
}
