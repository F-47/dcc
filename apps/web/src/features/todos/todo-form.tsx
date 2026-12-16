import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { createTodoPayloadSchema, type TCreateTodoPayload, type TGetTodo } from "@dcc/shared";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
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

  const isPending = createTodoMutation.isPending || updateTodoMutation.isPending;

  const onSubmit = (payload: TCreateTodoPayload) => {
    const options = {
      onSuccess: () => {
        toast.add({
          title: isEditing ? "Todo updated" : "Todo added",
          description: `"${payload.title}" has been ${isEditing ? "updated" : "added to this project"}.`,
          type: "success",
        });

        setIsOpen(false);
      },
      onError: (error: Error) => {
        toast.add({
          title: `Error ${isEditing ? "updating" : "adding"} todo`,
          description: describeApiError(error, `Couldn't ${isEditing ? "update" : "add"} todo`),
          type: "error",
        });
      },
    };

    if (todo) {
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
      <FieldGroup className="gap-4">
        <Controller
          name="title"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="title">Title</FieldLabel>
              <Input {...field} id="title" placeholder="Ship the release notes" aria-invalid={fieldState.invalid} />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <Controller
          name="description"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="description">Description</FieldLabel>
              <Textarea
                {...field}
                value={field.value ?? ""}
                id="description"
                placeholder="Any extra details... (optional)"
                rows={3}
                aria-invalid={fieldState.invalid}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <Controller
          name="dueDate"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="dueDate">Due date</FieldLabel>
              <Input {...field} value={field.value ?? ""} id="dueDate" type="date" aria-invalid={fieldState.invalid} />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
      </FieldGroup>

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
