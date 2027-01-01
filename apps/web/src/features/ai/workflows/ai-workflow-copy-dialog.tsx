import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";
import {
  AI_TOOL_NAMES,
  aiWorkflowCopySchema,
  type TAiWorkflow,
  type TAiWorkflowCopy,
  type TAiWorkflowTool,
} from "@deveye/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { useCopyAiWorkflow } from "@/services/ai/ai-workflows";
import { describeApiError } from "@/services/api/axios";
import AiToolSelect from "../tools/ai-tool-select";
import SubagentSelect from "./subagent-select";
import { useToolSubagentNames } from "./use-tool-subagents";
import { workflowCommand } from "./workflow-command";

type Props = {
  workflow: TAiWorkflow;
  missingTools: TAiWorkflowTool[];
  projectId?: string;
  isOpen: boolean;
  onClose: () => void;
};

function AiWorkflowCopyDialog({ workflow, missingTools, projectId, isOpen, onClose }: Props) {
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Add {workflowCommand(workflow.tool, workflow.name)} to another tool</DialogTitle>
          <DialogDescription>
            The name, description and tasks carry over. Subagent names differ between tools, so pick one for each step.
          </DialogDescription>
        </DialogHeader>

        {isOpen && (
          <AiWorkflowCopyForm workflow={workflow} missingTools={missingTools} projectId={projectId} onClose={onClose} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function AiWorkflowCopyForm({ workflow, missingTools, projectId, onClose }: Omit<Props, "isOpen">) {
  const copyMutation = useCopyAiWorkflow(workflow.name, projectId);
  const form = useForm<TAiWorkflowCopy>({
    resolver: zodResolver(aiWorkflowCopySchema),
    defaultValues: {
      from: workflow.tool,
      tool: missingTools.length === 1 ? missingTools[0] : undefined,
      agents: workflow.steps.map(() => ""),
    },
  });
  const tool = useWatch({ control: form.control, name: "tool" }) ?? null;
  const subagents = useToolSubagentNames(tool, projectId);

  const onSubmit = (copy: TAiWorkflowCopy) =>
    copyMutation.mutate(copy, {
      onSuccess: (created) => {
        toast.add({
          title: `Added to ${AI_TOOL_NAMES[created.tool]}`,
          description: `Run it there with ${workflowCommand(created.tool, created.name)}.`,
          type: "success",
        });
        onClose();
      },
      onError: (error) =>
        toast.add({
          title: "Couldn't add the workflow",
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
              <FieldLabel htmlFor="copy-workflow-tool">AI tool</FieldLabel>
              <AiToolSelect
                id="copy-workflow-tool"
                tools={missingTools}
                value={field.value ?? null}
                onChange={(next) => {
                  field.onChange(next);
                  workflow.steps.forEach((_, index) => form.setValue(`agents.${index}`, ""));
                }}
                invalid={fieldState.invalid}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        {tool && (
          <div className="space-y-3">
            <p className="text-sm font-medium">Steps</p>
            {workflow.steps.map((step, index) => (
              <div key={index} className="space-y-2 rounded-lg border p-3">
                <Controller
                  name={`agents.${index}`}
                  control={form.control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <div className="flex items-center gap-2">
                        <span className="text-muted-foreground w-5 text-sm tabular-nums">{index + 1}.</span>
                        <SubagentSelect
                          label={`Subagent for step ${index + 1}`}
                          names={subagents.names}
                          isPending={subagents.isPending}
                          value={field.value}
                          onChange={field.onChange}
                          invalid={fieldState.invalid}
                        />
                      </div>
                      {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                    </Field>
                  )}
                />
                <p className="text-muted-foreground text-sm whitespace-pre-wrap">
                  Was <span className="text-foreground font-medium">{step.agent}</span>: {step.task}
                </p>
              </div>
            ))}
          </div>
        )}
      </FieldGroup>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" disabled={copyMutation.isPending} onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={copyMutation.isPending} disabledReason={!tool && "Choose an AI tool first"}>
          {copyMutation.isPending ? "Adding…" : "Add"}
        </Button>
      </div>
    </form>
  );
}

export default AiWorkflowCopyDialog;
