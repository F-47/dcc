import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";
import { AI_TOOL_IDS, AI_TOOL_NAMES, subagentCreateSchema, type TSubagentCreate } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { useCreateSubagent, usePrefetchSubagentModels } from "@/services/ai/ai";
import { describeApiError } from "@/services/api/axios";
import AiToolSelect from "../tools/ai-tool-select";
import ToolNotInstalledNote from "../tools/tool-not-installed-note";
import SubagentEffortField from "./subagent-effort-field";
import SubagentModelField from "./subagent-model-field";

type Props = {
  projectId?: string;
  isOpen: boolean;
  onClose: () => void;
};

function SubagentCreateDialog({ projectId, isOpen, onClose }: Props) {
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>New subagent</DialogTitle>
          <DialogDescription>
            DevEye writes it in each tool's own format{projectId ? " inside this project" : " in your home folder"}.
            Pick the tool first; the rest of the form follows its options.
          </DialogDescription>
        </DialogHeader>

        {isOpen && <SubagentCreateForm projectId={projectId} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function SubagentCreateForm({ projectId, onClose }: Pick<Props, "projectId" | "onClose">) {
  usePrefetchSubagentModels("opencode");
  const createMutation = useCreateSubagent(projectId);
  const form = useForm<TSubagentCreate>({
    resolver: zodResolver(subagentCreateSchema),
    defaultValues: { tool: undefined, model: null, effort: null, name: "", description: "", instructions: "" },
  });
  const [tool, model] = useWatch({ control: form.control, name: ["tool", "model"] });

  const onSubmit = (agent: TSubagentCreate) =>
    createMutation.mutate(agent, {
      onSuccess: (created) => {
        toast.add({
          title: `Created ${created.name}`,
          description: `Written for ${AI_TOOL_NAMES[agent.tool]}.`,
          type: "success",
        });
        onClose();
      },
      onError: (error) =>
        toast.add({
          title: "Couldn't create the subagent",
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4">
      <FieldGroup className="gap-4">
        <Controller
          name="tool"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="subagent-tool">AI tool</FieldLabel>
              <AiToolSelect
                id="subagent-tool"
                tools={AI_TOOL_IDS}
                value={field.value ?? null}
                onChange={(next) => {
                  field.onChange(next);
                  form.setValue("model", null);
                  form.setValue("effort", null);
                }}
                invalid={fieldState.invalid}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        {tool && (
          <>
            <ToolNotInstalledNote tool={tool} />

            <div className="grid items-start gap-4 sm:grid-cols-2">
              <Controller
                name="model"
                control={form.control}
                render={({ field, fieldState }) => (
                  <SubagentModelField
                    tool={tool}
                    value={field.value}
                    onChange={(next) => {
                      field.onChange(next);
                      form.setValue("effort", null);
                    }}
                    error={fieldState.error}
                  />
                )}
              />

              <Controller
                name="effort"
                control={form.control}
                render={({ field, fieldState }) => (
                  <SubagentEffortField
                    id="subagent-effort"
                    tool={tool}
                    model={model}
                    value={field.value}
                    onChange={field.onChange}
                    error={fieldState.error}
                  />
                )}
              />
            </div>

            <Controller
              name="name"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="subagent-name">Name</FieldLabel>
                  <Input {...field} id="subagent-name" placeholder="code-reviewer" aria-invalid={fieldState.invalid} />
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />

            <Controller
              name="description"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="subagent-description">When to use it</FieldLabel>
                  <Input
                    {...field}
                    id="subagent-description"
                    placeholder="Reviews a diff for bugs before it's committed"
                    aria-invalid={fieldState.invalid}
                  />
                  <FieldDescription>The main agent reads this to decide when to hand a task over.</FieldDescription>
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />

            <Controller
              name="instructions"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="subagent-instructions">Instructions</FieldLabel>
                  <Textarea
                    {...field}
                    id="subagent-instructions"
                    rows={8}
                    className="font-mono text-xs"
                    placeholder="You review code changes. Look for bugs first, then risky patterns…"
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />
          </>
        )}
      </FieldGroup>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" disabled={createMutation.isPending} onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={createMutation.isPending} disabledReason={!tool && "Choose an AI tool first"}>
          {createMutation.isPending ? "Creating…" : "Create subagent"}
        </Button>
      </div>
    </form>
  );
}

export default SubagentCreateDialog;
