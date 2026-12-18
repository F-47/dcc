import { Bot, CheckCircle2, ListPlus, ListTodo } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import GiveToAiDialog from "@/features/todos/give-to-ai-dialog";
import { describeApiError } from "@/services/api/axios";
import { useCreateTodo, useGetTodos } from "@/services/todos";

// The limits of a todo, which the AI's text isn't held to.
const MAX_TITLE = 200;
const MAX_DESCRIPTION = 1000;

type Props = {
  projectId: string;
  name: string;
  description: string;
};

function LimitationActions({ projectId, name, description }: Props) {
  const { data: todos } = useGetTodos(projectId);
  const createMutation = useCreateTodo(projectId);
  const [aiTodoIds, setAiTodoIds] = useState<number[] | null>(null);

  const title = name.trim().slice(0, MAX_TITLE).trim();
  const matching = todos?.filter((todo) => todo.title === title) ?? [];
  const todo = matching.find(({ isCompleted }) => !isCompleted) ?? matching[0];

  if (todo?.isCompleted) {
    return (
      <p className="text-success flex items-center gap-1.5 pt-1 text-xs">
        <CheckCircle2 className="size-3.5" />
        Todo completed. Write the summary again to check it.
      </p>
    );
  }

  const addTodo = (onAdded: (todoId: number) => void) =>
    createMutation.mutate(
      { title, description: description.trim().slice(0, MAX_DESCRIPTION).trim() },
      {
        onSuccess: ({ id }) => onAdded(id),
        onError: (error) =>
          toast.add({
            title: "Couldn't add the todo",
            description: describeApiError(error, "Something went wrong"),
            type: "error",
          }),
      },
    );

  const isDisabled = !todos || createMutation.isPending;

  return (
    <div className="flex flex-wrap items-center gap-2 pt-1.5">
      {todo ? (
        <Button
          variant="ghost"
          size="sm"
          nativeButton={false}
          render={<Link to={`/projects/${projectId}/todos`} aria-label={`Open todos, "${name}" is in them`} />}
        >
          <ListTodo />
          In todos
        </Button>
      ) : (
        <Button
          variant="outline"
          size="sm"
          disabled={isDisabled}
          aria-label={`Add "${name}" to todos`}
          onClick={() => addTodo(() => toast.add({ title: "Added to todos", description: title, type: "success" }))}
        >
          <ListPlus />
          Add to todos
        </Button>
      )}

      <Button
        variant="outline"
        size="sm"
        disabled={isDisabled}
        aria-label={`Fix "${name}" with AI`}
        onClick={() => (todo ? setAiTodoIds([todo.id]) : addTodo((todoId) => setAiTodoIds([todoId])))}
      >
        <Bot />
        Fix with AI
      </Button>

      <GiveToAiDialog
        projectId={projectId}
        openTodos={todos?.filter(({ isCompleted }) => !isCompleted) ?? []}
        selectedIds={aiTodoIds}
        onClose={() => setAiTodoIds(null)}
      />
    </div>
  );
}

export default LimitationActions;
