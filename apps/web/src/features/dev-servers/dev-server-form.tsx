import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Play } from "lucide-react";
import { useEffect } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import {
  startDevServerFormSchema,
  type TProjectWorkspace,
  type TStartDevServerFormValues,
  type TStartDevServerPayload,
} from "@deveye/shared";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/components/ui/toast";
import { describeApiError, type ApiError } from "@/services/api/axios";
import { useStartDevServer } from "@/services/dev-servers/dev-servers";
import { useGetProjectScripts } from "@/services/projects/projects";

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
      <FieldGroup className="gap-4">
        <Controller
          name="workspacePath"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="workspacePath">Workspace</FieldLabel>

              <Select
                value={field.value}
                onValueChange={(value) => {
                  if (!value) return;

                  const workspace = workspaces.find((item) => item.path === value);

                  form.setValue("workspacePath", value, { shouldValidate: true });
                  form.setValue("script", workspace?.scripts[0]?.name ?? "", { shouldValidate: true });
                }}
                disabled={isLoadingScripts || workspaces.length === 0 || isSubmitting}
              >
                <SelectTrigger id="workspacePath" aria-invalid={fieldState.invalid}>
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

              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <Controller
          name="script"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="script">Script</FieldLabel>

              <Select value={field.value} onValueChange={field.onChange} disabled={!selectedWorkspace || isSubmitting}>
                <SelectTrigger id="script" aria-invalid={fieldState.invalid}>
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

              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}

              {selectedWorkspace && (
                <FieldDescription className="text-xs">
                  {selectedWorkspace.packageManager} · {selectedWorkspace.path}
                </FieldDescription>
              )}
            </Field>
          )}
        />

        <Controller
          name="port"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="port">
                Port <span className="text-muted-foreground">(optional)</span>
              </FieldLabel>

              <Input
                {...field}
                id="port"
                type="number"
                min={1}
                max={65535}
                placeholder="e.g. 5173"
                aria-invalid={fieldState.invalid}
                disabled={isSubmitting}
              />

              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}

              <FieldDescription className="text-xs">
                Vite, Next.js, Astro and Nuxt get a --port flag; other tools receive the PORT environment variable.
              </FieldDescription>
            </Field>
          )}
        />
      </FieldGroup>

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

        <Button
          type="submit"
          disabled={isSubmitting || isLoadingScripts}
          disabledReason={
            workspaces.length === 0 &&
            !isLoadingScripts &&
            (scriptsQuery.isError ? "This project's scripts couldn't be read" : "This project has no scripts to run")
          }
        >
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
