import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TGetTodo } from "@deveye/shared";
import { useCreateTodo, useGetTodos } from "@/services/todos";
import LimitationActions from "./limitation-actions";

vi.mock("@/components/ui/toast", () => ({ toast: { add: vi.fn() } }));
vi.mock("@/services/todos", () => ({ useCreateTodo: vi.fn(), useGetTodos: vi.fn() }));
vi.mock("@/features/todos/give-to-ai-dialog", () => ({
  default: ({ selectedIds }: { selectedIds: number[] | null }) =>
    selectedIds && <div role="dialog">{selectedIds.join()}</div>,
}));

const createTodo = vi.fn();

function renderWith(todos: Partial<TGetTodo>[], name = "No rate limit") {
  vi.mocked(useGetTodos).mockReturnValue({ data: todos } as never);
  render(<LimitationActions projectId="1" name={name} description="Sign-in can be retried forever." />, {
    wrapper: MemoryRouter,
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  createTodo.mockImplementation((_todo, { onSuccess }) => onSuccess({ id: 7 }));
  vi.mocked(useCreateTodo).mockReturnValue({ mutate: createTodo, isPending: false } as never);
});

describe("LimitationActions", () => {
  it("adds the limitation as a todo without starting AI", async () => {
    renderWith([]);

    await userEvent.click(screen.getByRole("button", { name: /to todos/ }));

    expect(createTodo).toHaveBeenCalledWith(
      { title: "No rate limit", description: "Sign-in can be retried forever." },
      expect.anything(),
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("saves a todo first when fixing with AI", async () => {
    renderWith([]);

    await userEvent.click(screen.getByRole("button", { name: /with AI/ }));

    expect(createTodo).toHaveBeenCalledOnce();
    expect(screen.getByRole("dialog")).toHaveTextContent("7");
  });

  it("reuses the open todo instead of adding another", async () => {
    renderWith([
      { id: 3, title: "No rate limit", isCompleted: true },
      { id: 4, title: "No rate limit", isCompleted: false },
    ]);
    expect(screen.queryByRole("button", { name: /to todos/ })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /with AI/ }));

    expect(createTodo).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toHaveTextContent("4");
  });

  it("offers nothing more once its todo is completed", () => {
    renderWith([{ id: 3, title: "No rate limit", isCompleted: true }]);

    expect(screen.getByText(/Todo completed/)).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("cuts a title that is too long for a todo", async () => {
    renderWith([], "x".repeat(250));

    await userEvent.click(screen.getByRole("button", { name: /to todos/ }));

    expect(createTodo.mock.calls[0][0].title).toHaveLength(200);
  });
});
