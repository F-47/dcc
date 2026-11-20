import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Play } from "lucide-react";
import { useEffect } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import {
  startDevServerFormSchema,
  type TProjectWorkspace,
  type TStartDevServerFormValues,
  type TStartDevServerPayload,
} from "@dcc/shared";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/components/ui/toast";
import { describeApiError, type ApiError } from "@/services/axios";
import { useStartDevServer } from "@/services/dev-servers";
import { useGetProjectScripts } from "@/services/projects";

const NO_WORKSPACES: TProjectWorkspace[] = [];

type Props = {
  projectId: string;
  setIsOpen: (isOpen: boolean) => void;
};

function DevServerForm({ projectId, setIsOpen }: Props) {
  const scriptsQuery = useGetProjectScripts(projectId);

  const workspaces = scriptsQuery.data?.workspaces ?? NO_WORKSPACES;

  const form = useForm<TStartDevServerFormValues, unknown, TStartDevServerPayload>({
    resolver: zodResolver(startDevServerFormSchema),
    defaultValues: {
      workspacePath: "",
      script: "",
      port: "",
    },
  });

  const errors = form.formState.errors;
  const workspacePath = useWatch({ control: form.control, name: "workspacePath" });

  const selectedWorkspace = workspaces.find((workspace) => workspace.path === workspacePath);
  const availableScripts = selectedWorkspace?.scripts ?? [];

  const startMutation = useStartDevServer(projectId);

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
    startMutation.mutate(values, {
      onSuccess: () => {
        toast.add({
          title: "Development server started",
          description: "Your development server has been started successfully.",
          type: "success",
        });
        setIsOpen(false);
      },
      onError: (error) => {
        if (values.port !== undefined && (error as Partial<ApiError>).status === 409) {
          form.setError("port", { message: describeApiError(error, "This port is already in use") });
          return;
        }

        toast.add({
          title: "Couldn't start development server",
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        });
      },
    });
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
          Vite, Next.js, Astro and Nuxt get a --port flag; other tools receive the PORT environment variable.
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
