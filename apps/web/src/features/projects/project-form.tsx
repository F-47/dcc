import { zodResolver } from "@hookform/resolvers/zod";
import { FolderOpen, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { createProjectPayloadSchema, type TCreateProjectPayload, type TGetProject } from "@dcc/shared";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
import { selectProjectFolder, useCreateProject, useUpdateProject } from "@/services/projects/projects";
import ProjectGroupField from "./project-group-field";

type Props = {
  project?: TGetProject;
  isPending?: boolean;
  setIsOpen: (isOpen: boolean) => void;
};

function ProjectForm({ project, isPending = false, setIsOpen }: Props) {
  const isEditing = Boolean(project);
  const createProjectMutation = useCreateProject();
  const updateProjectMutation = useUpdateProject(String(project?.id ?? ""));

  const [isBrowsing, setIsBrowsing] = useState(false);
  const browseController = useRef<AbortController | null>(null);

  const form = useForm<TCreateProjectPayload>({
    resolver: zodResolver(createProjectPayloadSchema),
    defaultValues: {
      name: project?.name || "",
      path: project?.path || "",
      group: project?.group ?? "",
    },
  });

  const onSubmit = (payload: TCreateProjectPayload) => {
    const options = {
      onSuccess: () => {
        toast.add({
          title: isEditing ? "Project updated" : "Project created",
          description: `Project "${payload.name}" has been ${isEditing ? "updated" : "created"} successfully.`,
          type: "success",
        });

        setIsOpen(false);
      },
      onError: (error: Error) => {
        toast.add({
          title: `Error ${isEditing ? "updating" : "creating"} project`,
          description: describeApiError(error, `Couldn't ${isEditing ? "update" : "create"} project`),
          type: "error",
        });
      },
    };

    if (isEditing) {
      updateProjectMutation.mutate(payload, options);
    } else {
      createProjectMutation.mutate(payload, options);
    }
  };

  const handleBrowse = async () => {
    const controller = new AbortController();
    browseController.current = controller;
    setIsBrowsing(true);

    try {
      const selectedPath = await selectProjectFolder(controller.signal);

      if (!selectedPath) return;

      form.setValue("path", selectedPath, {
        shouldValidate: true,
        shouldDirty: true,
      });

      form.setValue("name", selectedPath.split(/[\\/]/).pop() ?? "");
    } catch (error) {
      if (controller.signal.aborted) return;

      toast.add({
        title: "Folder selection failed",
        description: describeApiError(error, "Couldn't select folder"),
        type: "error",
      });
    } finally {
      setIsBrowsing(false);
    }
  };

  const isSubmitting = isPending || createProjectMutation.isPending || updateProjectMutation.isPending;

  useEffect(() => {
    form.reset({
      name: project?.name ?? "",
      path: project?.path ?? "",
      group: project?.group ?? "",
    });
  }, [project, form]);

  useEffect(() => () => browseController.current?.abort(), []);

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4">
      <FieldGroup className="gap-4">
        <Controller
          name="name"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="name">Project name</FieldLabel>
              <Input {...field} id="name" placeholder="Office Manager" aria-invalid={fieldState.invalid} />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <Controller
          name="path"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="path">Project path</FieldLabel>

              <div className="flex gap-2">
                <Input
                  {...field}
                  id="path"
                  placeholder="C:\Users\F47\Desktop\Code\office-manager"
                  aria-invalid={fieldState.invalid}
                />

                <Button type="button" variant="outline" onClick={handleBrowse} disabled={isBrowsing || isSubmitting}>
                  {isBrowsing ? <Loader2 className="size-4 animate-spin" /> : <FolderOpen className="size-4" />}
                  {isBrowsing ? "Opening..." : "Browse"}
                </Button>
              </div>

              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <Controller
          name="group"
          control={form.control}
          render={({ field, fieldState }) => (
            <ProjectGroupField value={field.value ?? ""} onChange={field.onChange} error={fieldState.error} />
          )}
        />
      </FieldGroup>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" disabled={isSubmitting} onClick={() => setIsOpen(false)}>
          Cancel
        </Button>

        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? (isEditing ? "Updating..." : "Creating...") : isEditing ? "Update project" : "Create project"}
        </Button>
      </div>
    </form>
  );
}

export default ProjectForm;
