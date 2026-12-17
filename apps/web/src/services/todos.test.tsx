import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createQueryWrapper } from "@/query-test-wrapper";
import { api } from "./api/axios";
import { useCreateTodo, useDeleteTodo, useGetTodos } from "./todos";

const envelope = (data: unknown) => ({ data: { data } }) as never;

beforeEach(() => {
  vi.restoreAllMocks();
});

describe("useGetTodos", () => {
  it("loads the project's todos and unwraps the envelope", async () => {
    const todos = [{ id: 1, title: "Ship it" }];
    const get = vi.spyOn(api, "get").mockResolvedValue(envelope(todos));

    const { result } = renderHook(() => useGetTodos("4"), createQueryWrapper());

    await waitFor(() => expect(result.current.data).toEqual(todos));
    expect(get).toHaveBeenCalledWith("/projects/4/todos");
  });

  it("waits for a project id", () => {
    const get = vi.spyOn(api, "get");

    const { result } = renderHook(() => useGetTodos(""), createQueryWrapper());

    expect(result.current.fetchStatus).toBe("idle");
    expect(get).not.toHaveBeenCalled();
  });
});

describe("todo changes", () => {
  it("post a new todo and reload the list", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValue(envelope({ id: 2 }));
    const { queryClient, wrapper } = createQueryWrapper();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => useCreateTodo("4"), { wrapper });
    await act(() => result.current.mutateAsync({ title: "Ship it" }));

    expect(post).toHaveBeenCalledWith("/projects/4/todos", { title: "Ship it" });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["projects", "4", "todos"] });
  });

  it("leave the list alone when the change fails", async () => {
    vi.spyOn(api, "delete").mockRejectedValue({ status: 500, message: "Boom" });
    const { queryClient, wrapper } = createQueryWrapper();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");

    const { result } = renderHook(() => useDeleteTodo("4"), { wrapper });
    await act(() => result.current.mutateAsync({ todoId: 2, closeIssue: false }).catch(() => {}));

    expect(invalidate).not.toHaveBeenCalled();
  });
});
