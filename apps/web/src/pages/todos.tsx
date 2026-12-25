import {
  AlertTriangle,
  Bot,
  CalendarClock,
  CheckCircle2,
  Circle,
  CircleDot,
  ExternalLink,
  ListChecks,
  ListTodo,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router";
import type { TGetTodo } from "@dcc/shared";
import ConfirmRemoveDialog from "@/components/confirm-remove-dialog";
import OverviewCard from "@/components/overview-card";
import PageIntro from "@/components/page-intro";
import EmptyState from "@/components/states/empty-state";
import QueryFallback from "@/components/states/query-fallback";
import SectionError from "@/components/states/section-error";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import CreateIssueDialog from "@/features/todos/create-issue-dialog";
import GiveToAiDialog from "@/features/todos/give-to-ai-dialog";
import TodoForm from "@/features/todos/todo-form";
import { describeApiError } from "@/services/api/axios";
import {
  useDeleteTodo,
  useGetIssueTarget,
  useGetTodos,
  useIsCreatingTodoWithIssue,
  useSetTodoCompletion,
  useSyncIssues,
} from "@/services/todos";
import { formatDate, todayLocalDay } from "@/utils/date";
import { pluralize } from "@/utils/pluralize";
import { STATE_TONES, TONES } from "@/utils/tone";

function isOverdue(todo: TGetTodo): boolean {
  if (!todo.dueDate || todo.isCompleted) return false;

  return todo.dueDate.slice(0, 10) < todayLocalDay();
}

function TodosPage() {
  const { projectId = "" } = useParams();

  const todosQuery = useGetTodos(projectId);
  const todos = todosQuery.data;

  const completionMutation = useSetTodoCompletion(projectId);
  const deleteMutation = useDeleteTodo(projectId);
  const { data: issueTarget } = useGetIssueTarget(projectId);
  const syncQuery = useSyncIssues(projectId);
  const isCreatingIssue = useIsCreatingTodoWithIssue(projectId);

  const [tab, setTab] = useState<"open" | "completed">("open");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingTodo, setEditingTodo] = useState<TGetTodo | null>(null);
  const [issueTodo, setIssueTodo] = useState<TGetTodo | null>(null);
  const [aiTodoIds, setAiTodoIds] = useState<number[] | null>(null);
  const [deletingTodo, setDeletingTodo] = useState<TGetTodo | null>(null);
  const [closeIssue, setCloseIssue] = useState(true);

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

  if (!todos) {
    return (
      <QueryFallback
        query={todosQuery}
        loadingLabel="Loading todos..."
        errorTitle="Couldn't load todos"
        errorFallback="We couldn't retrieve this project's todos."
        backTo={{ to: `/projects/${projectId}`, label: "Back to project" }}
      />
    );
  }

  const openTodos = todos.filter((todo) => !todo.isCompleted);
  const completedTodos = todos.filter((todo) => todo.isCompleted);
  const shownTodos = tab === "open" ? openTodos : completedTodos;
  const overdueCount = openTodos.filter((todo) => isOverdue(todo)).length;

  const handleCompletionChange = (todo: TGetTodo, isCompleted: boolean) => {
    completionMutation.mutate(
      {
        todoId: todo.id,
        isCompleted,
      },
      {
        onSuccess: ({ issueWarning }) => {
          if (issueWarning) toast.add({ title: "Issue not updated", description: issueWarning, type: "warning" });
        },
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

  const handleSync = async () => {
    const { data: result, isError } = await syncQuery.refetch();
    if (isError || !result) return;

    toast.add({
      title: "Issues synced",
      description:
        result.added + result.updated > 0
          ? `${pluralize(result.added, "todo")} added, ${result.updated} updated.`
          : "Everything was already up to date.",
      type: "success",
    });
  };

  const canCloseIssue = Boolean(deletingTodo?.issueUrl) && !deletingTodo?.isCompleted;

  const handleDelete = () => {
    if (!deletingTodo) return;

    deleteMutation.mutate(
      { todoId: deletingTodo.id, closeIssue: canCloseIssue && closeIssue },
      {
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
      },
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <PageIntro
          icon={ListChecks}
          category="Project"
          title="Todos"
          description="Track what's left to do for this project and check it off as you go."
        />

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={!issueTarget?.repository || syncQuery.isFetching}
            title={issueTarget?.reason ?? undefined}
            onClick={() => void handleSync()}
          >
            <RefreshCw className={`size-4 ${syncQuery.isFetching ? "animate-spin" : ""}`} />
            {syncQuery.isFetching ? "Syncing..." : "Sync issues"}
          </Button>

          <Button
            variant="outline"
            disabled={openTodos.length === 0}
            onClick={() => setAiTodoIds(openTodos.map((todo) => todo.id))}
          >
            <Bot className="size-4" />
            Finish with AI
          </Button>

          <Dialog open={isFormOpen} onOpenChange={(open) => !isCreatingIssue && handleFormChange(open)}>
            <DialogTrigger
              render={
                <Button>
                  <Plus className="size-4" />
                  Add todo
                </Button>
              }
            />
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{editingTodo ? "Edit todo" : "Add new todo"}</DialogTitle>
                <DialogDescription>
                  {editingTodo
                    ? "Update the details of your todo."
                    : "Create a new todo to keep track of your project tasks."}
                </DialogDescription>
              </DialogHeader>

              <TodoForm todo={editingTodo ?? undefined} projectId={projectId} setIsOpen={handleFormChange} />
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {syncQuery.isError && !syncQuery.isFetching && (
        <SectionError error={syncQuery.error} fallback="Couldn't sync issues." onRetry={() => void handleSync()} />
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <OverviewCard label="Total" value={String(todos.length)} icon={ListChecks} tone={TONES[0]} />
        <OverviewCard label="Open" value={String(openTodos.length)} icon={Circle} tone={TONES[1]} />
        <OverviewCard
          label="Completed"
          value={String(completedTodos.length)}
          icon={CheckCircle2}
          tone={STATE_TONES.success}
        />
        <OverviewCard
          label="Overdue"
          value={String(overdueCount)}
          icon={AlertTriangle}
          tone={overdueCount > 0 ? STATE_TONES.destructive : undefined}
        />
      </div>

      {todos.length === 0 ? (
        <EmptyState
          icon={ListTodo}
          title="No todos yet"
          description="Add your first todo to start tracking the work left to do for this project."
        />
      ) : (
        <Tabs value={tab} onValueChange={setTab} className="gap-4">
          <TabsList>
            <TabsTrigger value="open" className="px-3">
              Open ({openTodos.length})
            </TabsTrigger>
            <TabsTrigger value="completed" className="px-3">
              Completed ({completedTodos.length})
            </TabsTrigger>
          </TabsList>

          <TabsContent value={tab} className="border-border divide-border divide-y rounded-xl border">
            {shownTodos.length === 0 && (
              <p className="text-muted-foreground p-6 text-center">
                {tab === "open" ? "Nothing left to do." : "Nothing completed yet."}
              </p>
            )}

            {shownTodos.map((todo) => {
              const overdue = isOverdue(todo);

              return (
                <div key={todo.id} className="border-border flex items-start gap-3 p-4">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="-m-1 disabled:cursor-wait"
                    disabled={completionMutation.isPending}
                    onClick={() => handleCompletionChange(todo, !todo.isCompleted)}
                    aria-label={`${todo.isCompleted ? "Reopen" : "Complete"} "${todo.title}"`}
                    title={todo.isCompleted ? "Reopen" : "Mark as completed"}
                  >
                    {todo.isCompleted ? (
                      <CheckCircle2 className="text-primary size-5" />
                    ) : (
                      <Circle className="text-muted-foreground size-5" />
                    )}
                  </Button>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p
                        className={
                          todo.isCompleted
                            ? "text-muted-foreground text-sm line-through"
                            : "text-foreground text-sm font-medium"
                        }
                      >
                        {todo.issueUrl ? (
                          <a href={todo.issueUrl} target="_blank" rel="noreferrer" className="hover:underline">
                            {todo.title}
                          </a>
                        ) : (
                          todo.title
                        )}
                      </p>

                      {todo.dueDate && (
                        <Badge variant={overdue ? "destructive" : "outline"} className="gap-1">
                          <CalendarClock className="size-3" />
                          {overdue ? "Overdue" : "Due"} {formatDate(todo.dueDate, "calendarDay")}
                        </Badge>
                      )}
                    </div>

                    {todo.description && (
                      <p className="text-muted-foreground text-xs whitespace-pre-wrap">{todo.description}</p>
                    )}

                    {todo.isCompleted && todo.completedAt && (
                      <p className="text-muted-foreground text-xs">Completed {formatDate(todo.completedAt)}</p>
                    )}
                  </div>

                  <div className="flex shrink-0 gap-1">
                    {todo.issueUrl && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        nativeButton={false}
                        render={<a href={todo.issueUrl} target="_blank" rel="noreferrer" />}
                        aria-label={`Open the issue for "${todo.title}"`}
                        title="Open issue"
                      >
                        <ExternalLink />
                      </Button>
                    )}

                    {!todo.issueUrl && !todo.isCompleted && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setIssueTodo(todo)}
                        aria-label={`Create an issue for "${todo.title}"`}
                        title="Create issue"
                      >
                        <CircleDot />
                      </Button>
                    )}

                    {!todo.isCompleted && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setAiTodoIds([todo.id])}
                        aria-label={`Give "${todo.title}" to AI`}
                        title="Finish with AI"
                      >
                        <Bot />
                      </Button>
                    )}

                    <Button variant="ghost" size="icon-sm" onClick={() => setEditingTodo(todo)} aria-label="Edit todo">
                      <Pencil />
                    </Button>

                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => {
                        setCloseIssue(true);
                        setDeletingTodo(todo);
                      }}
                      aria-label="Delete todo"
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </div>
              );
            })}
          </TabsContent>
        </Tabs>
      )}

      <GiveToAiDialog
        projectId={projectId}
        openTodos={openTodos}
        selectedIds={aiTodoIds}
        onClose={() => setAiTodoIds(null)}
      />

      <CreateIssueDialog projectId={projectId} todo={issueTodo} onClose={() => setIssueTodo(null)} />

      <ConfirmRemoveDialog
        open={Boolean(deletingTodo)}
        onOpenChange={(open) => {
          if (!open) setDeletingTodo(null);
        }}
        title="Remove todo?"
        body={
          <>
            This will permanently remove <span className="text-foreground font-medium">"{deletingTodo?.title}"</span>{" "}
            from this project.
            {canCloseIssue && (
              <label className="text-foreground mt-3 flex items-center gap-2">
                <Input
                  type="checkbox"
                  className="size-4"
                  checked={closeIssue}
                  disabled={deleteMutation.isPending}
                  onChange={(event) => setCloseIssue(event.target.checked)}
                />
                Also close its issue
              </label>
            )}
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

export default TodosPage;
