import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { createTodoPayloadSchema, type TCreateTodoPayload, type TGetTodo } from "@dcc/shared";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/axios";
import { useCreateTodo, useUpdateTodo } from "@/services/todos";

type Props = {
  todo?: TGetTodo;
  projectId: string;
  setIsOpen: (isOpen: boolean) => void;
};

function TodoForm({ todo, projectId, setIsOpen }: Props) {
  const isEditing = Boolean(todo);
  const createTodoMutation = useCreateTodo(projectId);
  const updateTodoMutation = useUpdateTodo(projectId);

  const form = useForm<TCreateTodoPayload>({
    resolver: zodResolver(createTodoPayloadSchema),
    defaultValues: {
      title: todo?.title ?? "",
      description: todo?.description ?? "",
      dueDate: todo?.dueDate ? todo.dueDate.slice(0, 10) : "",
    },
  });

  const errors = form.formState.errors;
  const isPending = createTodoMutation.isPending || updateTodoMutation.isPending;

  const handleSuccess = (payload: TCreateTodoPayload) => {
    toast.add({
      title: isEditing ? "Todo updated" : "Todo added",
      description: `"${payload.title}" has been ${isEditing ? "updated" : "added to this project"}.`,
      type: "success",
    });

    setIsOpen(false);
  };

  const handleError = (error: Error) => {
    toast.add({
      title: `Error ${isEditing ? "updating" : "adding"} todo`,
      description: describeApiError(error, `Couldn't ${isEditing ? "update" : "add"} todo`),
      type: "error",
    });
  };

  const onSubmit = (payload: TCreateTodoPayload) => {
    const options = {
      onSuccess: () => handleSuccess(payload),
      onError: handleError,
    };

    if (isEditing && todo) {
      updateTodoMutation.mutate({ todoId: todo.id, todo: payload }, options);
    } else {
      createTodoMutation.mutate(payload, options);
    }
  };

  useEffect(() => {
    form.reset({
      title: todo?.title ?? "",
      description: todo?.description ?? "",
      dueDate: todo?.dueDate ? todo.dueDate.slice(0, 10) : "",
    });
  }, [todo, form]);

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4">
      <Field>
        <FieldLabel htmlFor="title">Title</FieldLabel>
        <Input
          id="title"
          {...form.register("title")}
          placeholder="Ship the release notes"
          aria-invalid={Boolean(errors.title)}
        />
        {errors.title && <FieldError errors={[errors.title]} />}
      </Field>

      <Field>
        <FieldLabel htmlFor="description">Description</FieldLabel>
        <Textarea
          id="description"
          {...form.register("description")}
          placeholder="Any extra details... (optional)"
          rows={3}
        />
        {errors.description && <FieldError errors={[errors.description]} />}
      </Field>

      <Field>
        <FieldLabel htmlFor="dueDate">Due date</FieldLabel>
        <Input id="dueDate" type="date" {...form.register("dueDate")} />
        {errors.dueDate && <FieldError errors={[errors.dueDate]} />}
      </Field>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={() => setIsOpen(false)}>
          Cancel
        </Button>

        <Button type="submit" disabled={isPending}>
          {isPending ? (isEditing ? "Saving..." : "Adding...") : isEditing ? "Save changes" : "Add todo"}
        </Button>
      </div>
    </form>
  );
}

export default TodoForm;
