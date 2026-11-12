import ConfirmRemoveDialog from "@/components/confirm-remove-dialog";
import EmptyState from "@/components/empty-state";
import OverviewCard from "@/components/overview-card";
import PageIntro from "@/components/page-intro";
import QueryErrorState from "@/components/query-error-state";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTrigger } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/axios";
import { useDeleteTodo, useGetTodos, useSetTodoCompletion } from "@/services/todos";
import { formatDate, formatDateTime } from "@/utils/date";
import type { TGetTodo } from "@dcc/shared";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Circle,
  ListChecks,
  ListTodo,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router";
import TodoForm from "./components/todo-form";

type Props = {};

function isOverdue(todo: TGetTodo): boolean {
  if (!todo.dueDate || todo.isCompleted) return false;

  return new Date(todo.dueDate).getTime() < Date.now();
}

function Todos({}: Props) {
  const { projectId = "" } = useParams();

  const { data: response, isPending, isError, error, refetch } = useGetTodos(projectId);

  const completionMutation = useSetTodoCompletion(projectId);
  const deleteMutation = useDeleteTodo(projectId);

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingTodo, setEditingTodo] = useState<TGetTodo | null>(null);
  const [deletingTodo, setDeletingTodo] = useState<TGetTodo | null>(null);

  const isFormOpen = isCreateOpen || Boolean(editingTodo);

  const handleFormChange = (open: boolean) => {
    if (open) {
      setIsCreateOpen(true);
    } else {
      setIsCreateOpen(false);
      setEditingTodo(null);
    }
  };

  if (!projectId) {
    return (
      <EmptyState
        icon={ListChecks}
        title="Project not found"
        description="The project ID is missing or invalid."
        action={<Button render={<Link to="/projects">Back to projects</Link>} />}
      />
    );
  }

  if (isPending) return <p className="text-ink-soft p-8 text-sm">Loading todos...</p>;

  if (isError) {
    return (
      <QueryErrorState
        title="Couldn't load todos"
        error={error}
        fallback="We couldn't retrieve this project's todos."
        onRetry={() => refetch()}
        backTo={{ to: `/projects/${projectId}`, label: "Back to project" }}
      />
    );
  }

  const todos = response?.data ?? [];
  const openTodos = todos.filter((todo) => !todo.isCompleted);
  const completedTodos = todos.filter((todo) => todo.isCompleted);
  const overdueCount = openTodos.filter((todo) => isOverdue(todo)).length;

  const handleCompletionChange = (todo: TGetTodo, isCompleted: boolean) => {
    completionMutation.mutate(
      {
        todoId: todo.id,
        isCompleted,
      },
      {
        onError: (mutationError) => {
          toast.add({
            title: "Couldn't update todo",
            description: describeApiError(mutationError, "Couldn't update this todo's completion status"),
            type: "error",
          });
        },
      },
    );
  };

  const handleDelete = () => {
    if (!deletingTodo) return;

    deleteMutation.mutate(deletingTodo.id, {
      onSuccess: () => {
        toast.add({
          title: "Todo removed",
          description: `"${deletingTodo.title}" has been removed from this project.`,
          type: "success",
        });

        setDeletingTodo(null);
      },
      onError: (mutationError) => {
        toast.add({
          title: "Error removing todo",
          description: describeApiError(mutationError, "Couldn't remove this todo"),
          type: "error",
        });
      },
    });
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <PageIntro
          icon={ListChecks}
          category="Project"
          title="Todos"
          description="Track what's left to do for this project and check it off as you go."
        />

        <Dialog open={isFormOpen} onOpenChange={handleFormChange}>
          <DialogTrigger
            render={
              <Button>
                <Plus className="size-4" />
                Add todo
              </Button>
            }
          />
          <DialogContent>
            <TodoForm todo={editingTodo ?? undefined} projectId={projectId} setIsOpen={handleFormChange} />
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <OverviewCard label="Total" value={String(todos.length)} icon={ListChecks} />
        <OverviewCard label="Open" value={String(openTodos.length)} icon={Circle} />
        <OverviewCard label="Completed" value={String(completedTodos.length)} icon={CheckCircle2} />
        <OverviewCard label="Overdue" value={String(overdueCount)} icon={AlertTriangle} />
      </div>

      {todos.length === 0 ? (
        <EmptyState
          icon={ListTodo}
          title="No todos yet"
          description="Add your first todo to start tracking the work left to do for this project."
          action={
            <Button onClick={() => setIsCreateOpen(true)}>
              <Plus className="size-4" />
              Add your first todo
            </Button>
          }
        />
      ) : (
        <section className="space-y-5">
          <div>
            <h2 className="text-ink text-lg font-semibold">All todos</h2>
            <p className="text-ink-soft text-sm">
              {openTodos.length} open · {completedTodos.length} completed
            </p>
          </div>

          <div className="border-paper-line divide-paper-line divide-y rounded-xl border">
            {todos.map((todo) => {
              const overdue = isOverdue(todo);

              return (
                <div key={todo.id} className="border-paper-line flex items-start gap-3 p-4">
                  <button
                    type="button"
                    disabled={completionMutation.isPending}
                    onClick={() => handleCompletionChange(todo, !todo.isCompleted)}
                    aria-label={`${todo.isCompleted ? "Reopen" : "Complete"} "${todo.title}"`}
                    aria-pressed={todo.isCompleted}
                    aria-busy={completionMutation.isPending}
                    className="flex min-w-0 flex-1 items-start gap-3 text-left disabled:cursor-wait disabled:opacity-60"
                  >
                    <span className="mt-0.5 shrink-0">
                      {todo.isCompleted ? (
                        <CheckCircle2 className="text-primary size-5" />
                      ) : (
                        <Circle className="text-ink-soft size-5" />
                      )}
                    </span>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p
                          className={
                            todo.isCompleted ? "text-ink-soft text-sm line-through" : "text-ink text-sm font-medium"
                          }
                        >
                          {todo.title}
                        </p>

                        {todo.dueDate && (
                          <Badge variant={overdue ? "destructive" : "outline"} className="gap-1">
                            <CalendarClock className="size-3" />
                            {overdue ? "Overdue" : "Due"} {formatDate(todo.dueDate)}
                          </Badge>
                        )}

                        {todo.isCompleted && <Badge variant="secondary">Completed</Badge>}
                      </div>

                      {todo.description && (
                        <p className="text-ink-soft text-xs whitespace-pre-wrap">{todo.description}</p>
                      )}

                      {todo.isCompleted && todo.completedAt && (
                        <p className="text-ink-soft text-xs">Completed {formatDateTime(todo.completedAt)}</p>
                      )}
                    </div>
                  </button>

                  <div className="flex shrink-0 gap-1">
                    <Button variant="ghost" size="icon-sm" onClick={() => setEditingTodo(todo)} aria-label="Edit todo">
                      <Pencil />
                    </Button>

                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setDeletingTodo(todo)}
                      aria-label="Delete todo"
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <ConfirmRemoveDialog
        open={Boolean(deletingTodo)}
        onOpenChange={(open) => {
          if (!open) setDeletingTodo(null);
        }}
        title="Remove todo?"
        body={
          <>
            This will permanently remove <span className="text-ink font-medium">"{deletingTodo?.title}"</span> from this
            project.
          </>
        }
        confirmLabel="Remove todo"
        keepLabel="Keep it"
        pending={deleteMutation.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}

export default Todos;
