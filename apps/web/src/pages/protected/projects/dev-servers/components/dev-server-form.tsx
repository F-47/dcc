import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/axios";
import { startDevServer } from "@/services/dev-servers";
import { useGetProjectScripts } from "@/services/projects";
import { startServerSchema, type TStartDevServerFormValues, type TStartDevServerPayload } from "@dcc/shared";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Loader2, Play } from "lucide-react";
import { useEffect, useMemo } from "react";
import { Controller, useForm } from "react-hook-form";

type Props = {
  projectId: string;
  setIsOpen: (isOpen: boolean) => void;
};

function DevServerForm({ projectId, setIsOpen }: Props) {
  const queryClient = useQueryClient();
  const scriptsQuery = useGetProjectScripts(projectId);

  const workspaces = scriptsQuery.data?.data.workspaces ?? [];

  const form = useForm<TStartDevServerFormValues, unknown, TStartDevServerPayload>({
    resolver: zodResolver(startServerSchema),
    defaultValues: {
      workspacePath: "",
      script: "",
      port: "",
    },
  });

  const errors = form.formState.errors;
  const workspacePath = form.watch("workspacePath");

  const selectedWorkspace = useMemo(
    () => workspaces.find((workspace) => workspace.path === workspacePath),
    [workspaces, workspacePath],
  );

  const availableScripts = selectedWorkspace?.scripts ?? [];

  const startMutation = useMutation({
    mutationFn: (values: TStartDevServerPayload) => startDevServer(projectId, values),
    onSuccess: async () => {
      toast.add({
        title: "Development server started",
        description: "Your development server has been started successfully.",
        type: "success",
      });

      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["projects", projectId, "dev-servers"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["dev-servers"],
        }),
      ]);

      setIsOpen(false);
    },
    onError: (error) => {
      toast.add({
        title: "Couldn't start development server",
        description: describeApiError(error, "Something went wrong"),
        type: "error",
      });
    },
  });

  useEffect(() => {
    if (workspaces.length === 0) return;

    const currentWorkspace = workspaces.find((workspace) => workspace.path === form.getValues("workspacePath"));

    if (currentWorkspace) return;

    const workspace = workspaces[0];

    form.setValue("workspacePath", workspace.path);
    form.setValue("script", workspace.scripts[0]?.name ?? "");
  }, [workspaces, form]);

  const handleWorkspaceChange = (value: string | null) => {
    if (!value) return;

    const workspace = workspaces.find((item) => item.path === value);

    form.setValue("workspacePath", value, { shouldValidate: true });
    form.setValue("script", workspace?.scripts[0]?.name ?? "", {
      shouldValidate: true,
    });
  };

  const onSubmit = (values: TStartDevServerPayload) => {
    startMutation.mutate(values);
  };

  const isSubmitting = startMutation.isPending;
  const isLoadingScripts = scriptsQuery.isLoading;

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4">
      <Field>
        <FieldLabel>Workspace</FieldLabel>

        <Controller
          control={form.control}
          name="workspacePath"
          render={({ field }) => (
            <Select
              value={field.value}
              onValueChange={handleWorkspaceChange}
              disabled={isLoadingScripts || workspaces.length === 0 || isSubmitting}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select a workspace" />
              </SelectTrigger>

              <SelectContent>
                {workspaces.map((workspace) => (
                  <SelectItem key={workspace.path} value={workspace.path}>
                    {workspace.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />

        {errors.workspacePath && <FieldError errors={[errors.workspacePath]} />}
      </Field>

      <Field>
        <FieldLabel>Script</FieldLabel>

        <Controller
          control={form.control}
          name="script"
          render={({ field }) => (
            <Select value={field.value} onValueChange={field.onChange} disabled={!selectedWorkspace || isSubmitting}>
              <SelectTrigger>
                <SelectValue placeholder="Select a script" />
              </SelectTrigger>

              <SelectContent>
                {availableScripts.map((script) => (
                  <SelectItem key={script.name} value={script.name}>
                    {script.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        />

        {errors.script && <FieldError errors={[errors.script]} />}

        {selectedWorkspace && (
          <p className="text-muted-foreground text-xs">
            {selectedWorkspace.packageManager} · {selectedWorkspace.path}
          </p>
        )}
      </Field>

      <Field>
        <FieldLabel htmlFor="port">
          Port <span className="text-muted-foreground">(optional)</span>
        </FieldLabel>

        <Input
          id="port"
          type="number"
          min={1}
          max={65535}
          placeholder="e.g. 5173"
          {...form.register("port")}
          aria-invalid={Boolean(errors.port)}
          disabled={isSubmitting}
        />

        {errors.port && <FieldError errors={[errors.port]} />}

        <p className="text-muted-foreground text-xs">
          Passed through the PORT environment variable. The script must support it.
        </p>
      </Field>

      {scriptsQuery.isError && (
        <p className="text-destructive text-sm">
          {describeApiError(scriptsQuery.error, "Couldn't load project scripts")}
        </p>
      )}

      {!isLoadingScripts && !scriptsQuery.isError && workspaces.length === 0 && (
        <p className="text-muted-foreground text-sm">No scripts were found in this project.</p>
      )}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" disabled={isSubmitting} onClick={() => setIsOpen(false)}>
          Cancel
        </Button>

        <Button type="submit" disabled={isSubmitting || isLoadingScripts || workspaces.length === 0}>
          {isSubmitting ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Starting...
            </>
          ) : (
            <>
              <Play className="size-4" />
              Start Server
            </>
          )}
        </Button>
      </div>
    </form>
  );
}

export default DevServerForm;
