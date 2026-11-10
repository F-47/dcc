import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { createProjectPayloadSchema, type TCreateProjectPayload, type TProject } from "@ddc/shared";
import { useEffect } from "react";

type Props = {
  project?: TProject;
  onSubmit: (payload: TCreateProjectPayload) => void;
  isPending?: boolean;
  onCancel?: () => void;
};

function ProjectForm({ project, onSubmit, isPending = false, onCancel }: Props) {
  const isEditing = Boolean(project);

  const form = useForm<TCreateProjectPayload>({
    resolver: zodResolver(createProjectPayloadSchema),
    defaultValues: {
      name: project?.name || "",
      path: project?.path || "",
    },
  });

  const errors = form.formState.errors;

  useEffect(() => {
    form.reset({
      name: project?.name ?? "",
      path: project?.path ?? "",
    });
  }, [project, form]);

  return (
    <form
      noValidate
      onSubmit={form.handleSubmit((values) => {
        onSubmit({
          name: values.name,
          path: values.path,
        });
      })}
      className="grid gap-4"
    >
      <Field>
        <FieldLabel htmlFor="name">Project name</FieldLabel>
        <Input id="name" {...form.register("name")} placeholder="Office Manager" aria-invalid={Boolean(errors.name)} />
        {errors.name && <FieldError errors={[errors.name]} />}
      </Field>

      <Field>
        <FieldLabel htmlFor="path">Project path</FieldLabel>
        <Input
          id="path"
          {...form.register("path")}
          placeholder="C:\Users\F47\Desktop\Code\office-manager"
          aria-invalid={Boolean(errors.path)}
        />
        {errors.path && <FieldError errors={[errors.path]} />}
      </Field>

      <div className="flex justify-end gap-2">
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}

        <Button type="submit" disabled={isPending}>
          {isPending ? (isEditing ? "Updating..." : "Creating...") : isEditing ? "Update project" : "Create project"}
        </Button>
      </div>
    </form>
  );
}

export default ProjectForm;
