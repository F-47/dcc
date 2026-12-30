import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, TriangleAlert } from "lucide-react";
import { useEffect } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { createTodoPayloadSchema, type TGetTodo, type TSavedTodo } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
import { useCreateTodo, useCreateTodoWithIssue, useGetIssueTarget, useUpdateTodo } from "@/services/todos";

const todoFormSchema = createTodoPayloadSchema.extend({ createIssue: z.boolean() });

type TTodoFormValues = z.infer<typeof todoFormSchema>;

type Props = {
  todo?: TGetTodo;
  projectId: string;
  setIsOpen: (isOpen: boolean) => void;
};

function TodoForm({ todo, projectId, setIsOpen }: Props) {
  const isEditing = Boolean(todo);
  const createTodoMutation = useCreateTodo(projectId);
  const createWithIssueMutation = useCreateTodoWithIssue(projectId);
  const updateTodoMutation = useUpdateTodo(projectId);
  const { data: issueTarget } = useGetIssueTarget(projectId);
  const canCreateIssue = issueTarget?.repository !== null;

  const form = useForm<TTodoFormValues>({
    resolver: zodResolver(todoFormSchema),
    defaultValues: {
      title: todo?.title ?? "",
      description: todo?.description ?? "",
      dueDate: todo?.dueDate ? todo.dueDate.slice(0, 10) : "",
      createIssue: true,
    },
  });

  const isPending = createTodoMutation.isPending || createWithIssueMutation.isPending || updateTodoMutation.isPending;

  const onSubmit = ({ createIssue: withIssue, ...payload }: TTodoFormValues) => {
    const options = {
      onSuccess: (saved?: Partial<TSavedTodo>) => {
        toast.add({
          title: isEditing ? "Todo updated" : "Todo added",
          description:
            saved?.issueWarning ?? `"${payload.title}" has been ${isEditing ? "updated" : "added to this project"}.`,
          type: saved?.issueWarning ? "warning" : "success",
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
    } else if (withIssue && canCreateIssue) {
      createWithIssueMutation.mutate(payload, {
        ...options,
        onSuccess: ({ issueError }) => {
          if (!issueError) return options.onSuccess();

          toast.add({
            title: "Todo added, but not its issue",
            description: describeApiError(issueError, "Couldn't create the issue"),
            type: "error",
          });
          setIsOpen(false);
        },
      });
    } else {
      createTodoMutation.mutate(payload, options);
    }
  };

  useEffect(() => {
    form.reset({
      title: todo?.title ?? "",
      description: todo?.description ?? "",
      dueDate: todo?.dueDate ? todo.dueDate.slice(0, 10) : "",
      createIssue: true,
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

        {!isEditing && (
          <Controller
            name="createIssue"
            control={form.control}
            render={({ field: { value, ...field } }) => (
              <Field>
                <FieldLabel htmlFor="createIssue">
                  <Input
                    {...field}
                    id="createIssue"
                    type="checkbox"
                    className="size-4"
                    checked={value && canCreateIssue}
                    disabled={!canCreateIssue}
                    aria-describedby="createIssue-description"
                  />
                  Also create an issue
                </FieldLabel>
                {issueTarget?.reason ? (
                  <p
                    id="createIssue-description"
                    className="flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/5 p-3 text-sm text-amber-700 dark:text-amber-400"
                  >
                    <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                    {issueTarget.reason}
                  </p>
                ) : (
                  <FieldDescription id="createIssue-description" className="text-xs">
                    Adds it to {issueTarget?.repository ?? "the project's repository"}, where everyone with access can
                    see it.
                  </FieldDescription>
                )}
              </Field>
            )}
          />
        )}
      </FieldGroup>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" disabled={isPending} onClick={() => setIsOpen(false)}>
          Cancel
        </Button>

        <Button type="submit" disabled={isPending}>
          {isPending && <Loader2 className="size-4 animate-spin" />}
          {isPending
            ? isEditing
              ? "Saving..."
              : createWithIssueMutation.isPending
                ? "Creating issue..."
                : "Adding..."
            : isEditing
              ? "Save changes"
              : "Add todo"}
        </Button>
      </div>
    </form>
  );
}

export default TodoForm;
