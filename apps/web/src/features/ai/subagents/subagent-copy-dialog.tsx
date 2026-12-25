import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";
import { AI_TOOL_NAMES, subagentCopySchema, type TSubagent, type TSubagentCopy } from "@dcc/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { useCopySubagent, useGetSubagentModels } from "@/services/ai/ai";
import { describeApiError } from "@/services/api/axios";
import AiToolSelect from "../tools/ai-tool-select";
import SubagentEffortField from "./subagent-effort-field";
import { missingToolsOf } from "./subagent-missing-tools";
import SubagentModelField from "./subagent-model-field";

type Props = {
  agent: TSubagent;
  projectId?: string;
  isOpen: boolean;
  onClose: () => void;
};

function SubagentCopyDialog({ agent, projectId, isOpen, onClose }: Props) {
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add {agent.name} to another tool</DialogTitle>
          <DialogDescription>
            dcc copies its description and instructions into the other tool's format. Only the model and effort are new.
          </DialogDescription>
        </DialogHeader>

        {isOpen && <SubagentCopyForm agent={agent} projectId={projectId} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function SubagentCopyForm({ agent, projectId, onClose }: Omit<Props, "isOpen">) {
  const missingTools = missingToolsOf(agent);
  const modelsQuery = useGetSubagentModels();
  const copyMutation = useCopySubagent(agent.id, projectId);
  const form = useForm<TSubagentCopy>({
    resolver: zodResolver(subagentCopySchema),
    defaultValues: { tool: missingTools.length === 1 ? missingTools[0] : undefined, model: null, effort: null },
  });
  const [tool, model] = useWatch({ control: form.control, name: ["tool", "model"] });

  const onSubmit = (target: TSubagentCopy) =>
    copyMutation.mutate(target, {
      onSuccess: () => {
        toast.add({ title: `Added ${agent.name} to ${AI_TOOL_NAMES[target.tool]}`, type: "success" });
        onClose();
      },
      onError: (error) =>
        toast.add({
          title: `Couldn't add ${agent.name}`,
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
              <FieldLabel htmlFor="copy-subagent-tool">AI tool</FieldLabel>
              <AiToolSelect
                id="copy-subagent-tool"
                tools={missingTools}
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
            <Controller
              name="model"
              control={form.control}
              render={({ field, fieldState }) => (
                <SubagentModelField
                  options={modelsQuery.data?.[tool]}
                  isError={modelsQuery.isError}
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
                  id="copy-subagent-effort"
                  tool={tool}
                  models={modelsQuery.data?.[tool]}
                  model={model}
                  value={field.value}
                  onChange={field.onChange}
                  error={fieldState.error}
                />
              )}
            />
          </>
        )}
      </FieldGroup>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" disabled={copyMutation.isPending} onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={!tool || copyMutation.isPending}>
          {copyMutation.isPending ? "Adding…" : "Add"}
        </Button>
      </div>
    </form>
  );
}

export default SubagentCopyDialog;
