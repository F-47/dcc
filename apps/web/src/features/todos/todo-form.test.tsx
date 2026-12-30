import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TGetTodo } from "@deveye/shared";
import { toast } from "@/components/ui/toast";
import { useCreateTodo, useCreateTodoWithIssue, useGetIssueTarget, useUpdateTodo } from "@/services/todos";
import TodoForm from "./todo-form";

vi.mock("@/components/ui/toast", () => ({ toast: { add: vi.fn() } }));
vi.mock("@/services/todos", () => ({
  useCreateTodo: vi.fn(),
  useCreateTodoWithIssue: vi.fn(),
  useGetIssueTarget: vi.fn(),
  useUpdateTodo: vi.fn(),
}));

const createTodo = vi.fn();
const updateTodo = vi.fn();
const setIsOpen = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(useCreateTodo).mockReturnValue({ mutate: createTodo, isPending: false } as never);
  vi.mocked(useCreateTodoWithIssue).mockReturnValue({ mutate: vi.fn(), isPending: false } as never);
  vi.mocked(useGetIssueTarget).mockReturnValue({ data: { repository: null, reason: "No remote." } } as never);
  vi.mocked(useUpdateTodo).mockReturnValue({ mutate: updateTodo, isPending: false } as never);
});

const existingTodo = {
  id: 9,
  projectId: 1,
  title: "Write docs",
  description: "For the API",
  dueDate: "2026-12-20T23:59:59.000Z",
} as TGetTodo;

describe("TodoForm when adding", () => {
  it("sends the todo with empty optional fields as null", async () => {
    render(<TodoForm projectId="1" setIsOpen={setIsOpen} />);

    await userEvent.type(screen.getByLabelText("Title"), "Ship it");
    await userEvent.click(screen.getByRole("button", { name: "Add todo" }));

    expect(createTodo).toHaveBeenCalledWith({ title: "Ship it", description: null, dueDate: null }, expect.anything());
  });

  it("turns a due date into the end of that day", async () => {
    render(<TodoForm projectId="1" setIsOpen={setIsOpen} />);

    await userEvent.type(screen.getByLabelText("Title"), "Ship it");
    await userEvent.type(screen.getByLabelText("Due date"), "2026-12-20");
    await userEvent.click(screen.getByRole("button", { name: "Add todo" }));

    expect(createTodo).toHaveBeenCalledWith(
      expect.objectContaining({ dueDate: "2026-12-20T23:59:59.000Z" }),
      expect.anything(),
    );
  });

  it("shows an error and sends nothing when the title is too short", async () => {
    render(<TodoForm projectId="1" setIsOpen={setIsOpen} />);

    await userEvent.type(screen.getByLabelText("Title"), "x");
    await userEvent.click(screen.getByRole("button", { name: "Add todo" }));

    expect(await screen.findByText("TODO title must be at least 2 characters long")).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toHaveAttribute("aria-invalid", "true");
    expect(createTodo).not.toHaveBeenCalled();
  });

  it("closes and confirms after saving", async () => {
    createTodo.mockImplementation((_payload, options) => options.onSuccess());
    render(<TodoForm projectId="1" setIsOpen={setIsOpen} />);

    await userEvent.type(screen.getByLabelText("Title"), "Ship it");
    await userEvent.click(screen.getByRole("button", { name: "Add todo" }));

    expect(setIsOpen).toHaveBeenCalledWith(false);
    expect(toast.add).toHaveBeenCalledWith(expect.objectContaining({ title: "Todo added", type: "success" }));
  });

  it("stays open and shows the agent's message when saving fails", async () => {
    createTodo.mockImplementation((_payload, options) => options.onError({ status: 500, message: "Disk full" }));
    render(<TodoForm projectId="1" setIsOpen={setIsOpen} />);

    await userEvent.type(screen.getByLabelText("Title"), "Ship it");
    await userEvent.click(screen.getByRole("button", { name: "Add todo" }));

    expect(setIsOpen).not.toHaveBeenCalled();
    expect(toast.add).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Error adding todo", description: "Disk full", type: "error" }),
    );
  });

  it("disables saving while a request is running", () => {
    vi.mocked(useCreateTodo).mockReturnValue({ mutate: createTodo, isPending: true } as never);
    render(<TodoForm projectId="1" setIsOpen={setIsOpen} />);

    expect(screen.getByRole("button", { name: "Adding..." })).toBeDisabled();
  });

  it("closes on cancel without saving", async () => {
    render(<TodoForm projectId="1" setIsOpen={setIsOpen} />);

    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(setIsOpen).toHaveBeenCalledWith(false);
    expect(createTodo).not.toHaveBeenCalled();
  });
});

describe("TodoForm when editing", () => {
  it("fills in the todo", () => {
    render(<TodoForm todo={existingTodo} projectId="1" setIsOpen={setIsOpen} />);

    expect(screen.getByLabelText("Title")).toHaveValue("Write docs");
    expect(screen.getByLabelText("Description")).toHaveValue("For the API");
    expect(screen.getByLabelText("Due date")).toHaveValue("2026-12-20");
  });

  it("updates the todo instead of adding one", async () => {
    render(<TodoForm todo={existingTodo} projectId="1" setIsOpen={setIsOpen} />);

    await userEvent.clear(screen.getByLabelText("Description"));
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));

    expect(createTodo).not.toHaveBeenCalled();
    expect(updateTodo).toHaveBeenCalledWith(
      { todoId: 9, todo: { title: "Write docs", description: null, dueDate: "2026-12-20T23:59:59.000Z" } },
      expect.anything(),
    );
  });
});
