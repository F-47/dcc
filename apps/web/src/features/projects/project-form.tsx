import { zodResolver } from "@hookform/resolvers/zod";
import { FolderOpen, Loader2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { createProjectPayloadSchema, type TCreateProjectPayload, type TGetProject } from "@dcc/shared";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/axios";
import { selectProjectFolder, useCreateProject, useUpdateProject } from "@/services/projects";
import GitAccountSuggestion from "../project-git-account/git-account-suggestion";

type Props = {
  project?: TGetProject;
  isPending?: boolean;
  setIsOpen: (isOpen: boolean) => void;
};

function ProjectForm({ project, isPending = false, setIsOpen }: Props) {
  const isEditing = Boolean(project);
  const createProjectMutation = useCreateProject();
  const updateProjectMutation = useUpdateProject(String(project?.id ?? ""));

  const [createdProject, setCreatedProject] = useState<TGetProject | null>(null);
  const [isBrowsing, setIsBrowsing] = useState(false);
  const browseController = useRef<AbortController | null>(null);

  const form = useForm<TCreateProjectPayload>({
    resolver: zodResolver(createProjectPayloadSchema),
    defaultValues: {
      name: project?.name || "",
      path: project?.path || "",
    },
  });

  const errors = form.formState.errors;
  const close = useCallback(() => setIsOpen(false), [setIsOpen]);

  const handleSuccess = (payload: TCreateProjectPayload) => {
    toast.add({
      title: isEditing ? "Project updated" : "Project created",
      description: `Project "${payload.name}" has been ${isEditing ? "updated" : "created"} successfully.`,
      type: "success",
    });
  };

  const handleError = (error: Error) => {
    toast.add({
      title: `Error ${isEditing ? "updating" : "creating"} project`,
      description: describeApiError(error, `Couldn't ${isEditing ? "update" : "create"} project`),
      type: "error",
    });
  };

  const onSubmit = (payload: TCreateProjectPayload) => {
    if (isEditing) {
      updateProjectMutation.mutate(payload, {
        onSuccess: () => {
          handleSuccess(payload);
          close();
        },
        onError: handleError,
      });
    } else {
      createProjectMutation.mutate(payload, {
        onSuccess: (created) => {
          handleSuccess(payload);
          setCreatedProject(created);
        },
        onError: handleError,
      });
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
    });
  }, [project, form]);

  useEffect(() => () => browseController.current?.abort(), []);

  if (createdProject) return <GitAccountSuggestion project={createdProject} onDone={close} />;

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4">
      <Field>
        <FieldLabel htmlFor="name">Project name</FieldLabel>
        <Input id="name" {...form.register("name")} placeholder="Office Manager" aria-invalid={Boolean(errors.name)} />
        {errors.name && <FieldError errors={[errors.name]} />}
      </Field>

      <Field>
        <FieldLabel htmlFor="path">Project path</FieldLabel>

        <div className="flex gap-2">
          <Input
            id="path"
            {...form.register("path")}
            placeholder="C:\Users\F47\Desktop\Code\office-manager"
            aria-invalid={Boolean(errors.path)}
          />

          <Button type="button" variant="outline" onClick={handleBrowse} disabled={isBrowsing || isSubmitting}>
            {isBrowsing ? <Loader2 className="size-4 animate-spin" /> : <FolderOpen className="size-4" />}
            {isBrowsing ? "Opening..." : "Browse"}
          </Button>
        </div>

        {errors.path && <FieldError errors={[errors.path]} />}
      </Field>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" disabled={isSubmitting} onClick={close}>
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
