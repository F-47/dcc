import { useIsMutating, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  TCreateTodoPayload,
  TGetTodo,
  TIssueSyncResult,
  TIssueTarget,
  TSavedTodo,
  TSetTodoCompletionPayload,
  TUpdateTodoPayload,
} from "@deveye/shared";
import { api } from "./api/axios";
import type { TApiEnvelope } from "./api/types";

const ISSUE_TIMEOUT_MS = 40_000;
const ISSUE_SYNC_FRESH_MS = 30_000;

const todoKeys = {
  project: (projectId: string) => ["projects", projectId, "todos"] as const,
  createWithIssue: (projectId: string) => ["projects", projectId, "todos", "create-with-issue"] as const,
  issueSync: (projectId: string) => ["issue-sync", projectId] as const,
  issueTarget: (projectId: string) => ["projects", projectId, "issue-target"] as const,
};

async function getTodos(projectId: string) {
  const response = await api.get<TApiEnvelope<TGetTodo[]>>(`/projects/${projectId}/todos`);
  return response.data.data;
}

export function useGetTodos(projectId: string) {
  return useQuery({
    queryKey: todoKeys.project(projectId),
    queryFn: () => getTodos(projectId),
    enabled: Boolean(projectId),
  });
}

async function createTodo(projectId: string, todo: TCreateTodoPayload) {
  const response = await api.post<TApiEnvelope<TGetTodo>>(`/projects/${projectId}/todos`, todo);
  return response.data.data;
}

export function useCreateTodo(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (todo: TCreateTodoPayload) => createTodo(projectId, todo),
    // Pending until the list has the new todo, so it can't be added twice.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: todoKeys.project(projectId) }),
  });
}

async function getIssueTarget(projectId: string) {
  const response = await api.get<TApiEnvelope<TIssueTarget>>(`/projects/${projectId}/todos/issue-target`);
  return response.data.data;
}

export function useGetIssueTarget(projectId: string) {
  return useQuery({
    queryKey: todoKeys.issueTarget(projectId),
    queryFn: () => getIssueTarget(projectId),
  });
}

async function syncIssues(projectId: string) {
  const response = await api.post<TApiEnvelope<TIssueSyncResult>>(
    `/projects/${projectId}/todos/sync-issues`,
    undefined,
    { timeout: ISSUE_TIMEOUT_MS },
  );
  return response.data.data;
}

export function useSyncIssues(projectId: string) {
  const queryClient = useQueryClient();
  const { data: issueTarget } = useGetIssueTarget(projectId);

  return useQuery({
    queryKey: todoKeys.issueSync(projectId),
    queryFn: async () => {
      const result = await syncIssues(projectId);

      if (result.added + result.updated > 0) {
        await queryClient.invalidateQueries({ queryKey: todoKeys.project(projectId) });
      }

      return result;
    },
    enabled: Boolean(issueTarget?.repository),
    staleTime: ISSUE_SYNC_FRESH_MS,
    refetchOnWindowFocus: true,
    retry: false,
  });
}

async function createTodoIssue(projectId: string, todoId: number) {
  const response = await api.post<TApiEnvelope<TGetTodo>>(`/projects/${projectId}/todos/${todoId}/issue`, undefined, {
    timeout: ISSUE_TIMEOUT_MS,
  });
  return response.data.data;
}

async function createTodoWithIssue(projectId: string, todo: TCreateTodoPayload) {
  const created = await createTodo(projectId, todo);

  try {
    await createTodoIssue(projectId, created.id);
    return { issueError: null };
  } catch (error) {
    return { issueError: error };
  }
}

export function useCreateTodoWithIssue(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: todoKeys.createWithIssue(projectId),
    mutationFn: (todo: TCreateTodoPayload) => createTodoWithIssue(projectId, todo),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: todoKeys.project(projectId) }),
  });
}

export function useIsCreatingTodoWithIssue(projectId: string) {
  return useIsMutating({ mutationKey: todoKeys.createWithIssue(projectId) }) > 0;
}

export function useCreateTodoIssue(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (todoId: number) => createTodoIssue(projectId, todoId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: todoKeys.project(projectId) });
    },
  });
}

async function updateTodo(projectId: string, todoId: number, todo: TUpdateTodoPayload) {
  const response = await api.patch<TApiEnvelope<TSavedTodo>>(`/projects/${projectId}/todos/${todoId}`, todo, {
    timeout: ISSUE_TIMEOUT_MS,
  });
  return response.data.data;
}

export function useUpdateTodo(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ todoId, todo }: { todoId: number; todo: TUpdateTodoPayload }) => updateTodo(projectId, todoId, todo),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: todoKeys.project(projectId) });
    },
  });
}

async function setTodoCompletion(projectId: string, todoId: number, payload: TSetTodoCompletionPayload) {
  const response = await api.patch<TApiEnvelope<TSavedTodo>>(
    `/projects/${projectId}/todos/${todoId}/completion`,
    payload,
    { timeout: ISSUE_TIMEOUT_MS },
  );
  return response.data.data;
}

export function useSetTodoCompletion(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ todoId, isCompleted }: { todoId: number; isCompleted: boolean }) =>
      setTodoCompletion(projectId, todoId, { isCompleted }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: todoKeys.project(projectId) });
    },
  });
}

type TDeleteTodo = { todoId: number; closeIssue: boolean };

async function deleteTodo(projectId: string, { todoId, closeIssue }: TDeleteTodo) {
  const response = await api.delete<TApiEnvelope<null>>(`/projects/${projectId}/todos/${todoId}`, {
    params: { closeIssue },
    timeout: ISSUE_TIMEOUT_MS,
  });
  return response.data.data;
}

export function useDeleteTodo(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: TDeleteTodo) => deleteTodo(projectId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: todoKeys.project(projectId) });
    },
  });
}
