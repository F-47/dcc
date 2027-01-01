import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import {
  AI_TOOL_NAMES,
  AI_WORKFLOW_MAX_STEPS,
  AI_WORKFLOW_TOOLS,
  aiWorkflowCreateSchema,
  type TAiWorkflow,
  type TAiWorkflowCreate,
} from "@deveye/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { useCreateAiWorkflow, useUpdateAiWorkflow } from "@/services/ai/ai-workflows";
import { describeApiError } from "@/services/api/axios";
import AiToolSelect from "../tools/ai-tool-select";
import ToolNotInstalledNote from "../tools/tool-not-installed-note";
import SubagentSelect from "./subagent-select";
import { useToolSubagentNames } from "./use-tool-subagents";
import { workflowCommand } from "./workflow-command";

const editSchema = aiWorkflowCreateSchema.extend({ name: z.string() });

type Props = {
  workflow?: TAiWorkflow;
  projectId?: string;
  isOpen: boolean;
  onClose: () => void;
};

function AiWorkflowDialog({ workflow, projectId, isOpen, onClose }: Props) {
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {workflow ? `Edit ${workflowCommand(workflow.tool, workflow.name)}` : "New AI workflow"}
          </DialogTitle>
          <DialogDescription>
            {workflow
              ? `Changes apply to ${AI_TOOL_NAMES[workflow.tool]} only. Copies in other tools stay as they are.`
              : `Steps run in order, each handed to one of the tool's subagents. DevEye saves it as a command for that tool ${projectId ? "inside this project" : "in your home folder"}.`}
          </DialogDescription>
        </DialogHeader>

        {isOpen && <AiWorkflowForm workflow={workflow} projectId={projectId} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function AiWorkflowForm({ workflow, projectId, onClose }: Omit<Props, "isOpen">) {
  const createMutation = useCreateAiWorkflow(projectId);
  const updateMutation = useUpdateAiWorkflow(projectId);
  const saveMutation = workflow ? updateMutation : createMutation;
  const form = useForm<TAiWorkflowCreate>({
    resolver: zodResolver(workflow ? editSchema : aiWorkflowCreateSchema),
    defaultValues: workflow ?? { tool: undefined, name: "", description: "", steps: [{ agent: "", task: "" }] },
  });
  const tool = useWatch({ control: form.control, name: "tool" }) ?? null;
  const subagents = useToolSubagentNames(tool, projectId);
  const steps = useFieldArray({ control: form.control, name: "steps" });
  const stepsError = form.formState.errors.steps?.root;

  const onSubmit = (values: TAiWorkflowCreate) =>
    saveMutation.mutate(values, {
      onSuccess: (saved) => {
        const command = workflowCommand(saved.tool, saved.name);
        toast.add({
          title: `${workflow ? "Saved" : "Created"} ${command}`,
          description: `Run it in ${AI_TOOL_NAMES[saved.tool]} with ${command} and what to work on.`,
          type: "success",
        });
        onClose();
      },
      onError: (error) =>
        toast.add({
          title: `Couldn't ${workflow ? "save" : "create"} the workflow`,
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4">
      <FieldGroup className="gap-4">
        {!workflow && (
          <Controller
            name="tool"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="workflow-tool">AI tool</FieldLabel>
                <AiToolSelect
                  id="workflow-tool"
                  tools={AI_WORKFLOW_TOOLS}
                  value={field.value ?? null}
                  onChange={(next) => {
                    field.onChange(next);
                    form.getValues("steps").forEach((_, index) => form.setValue(`steps.${index}.agent`, ""));
                  }}
                  invalid={fieldState.invalid}
                />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />
        )}

        {tool && (
          <>
            <ToolNotInstalledNote tool={tool} />

            {!workflow && (
              <Controller
                name="name"
                control={form.control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="workflow-name">Name</FieldLabel>
                    <Input {...field} id="workflow-name" placeholder="feature" aria-invalid={fieldState.invalid} />
                    <FieldDescription>
                      You run it as {workflowCommand(tool, "name")} in {AI_TOOL_NAMES[tool]}.
                    </FieldDescription>
                    {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                  </Field>
                )}
              />
            )}

            <Controller
              name="description"
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="workflow-description">What it's for</FieldLabel>
                  <Input
                    {...field}
                    id="workflow-description"
                    placeholder="Plan, build and review a feature"
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              )}
            />

            <div className="space-y-3">
              <p className="text-sm font-medium">Steps</p>
              {steps.fields.map((step, index) => (
                <div key={step.id} className="space-y-2 rounded-lg border p-3">
                  <Controller
                    name={`steps.${index}.agent`}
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
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Move step ${index + 1} up`}
                            disabledReason={index === 0 && "This is already the first step"}
                            onClick={() => steps.move(index, index - 1)}
                          >
                            <ArrowUp className="size-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Move step ${index + 1} down`}
                            disabledReason={index === steps.fields.length - 1 && "This is already the last step"}
                            onClick={() => steps.move(index, index + 1)}
                          >
                            <ArrowDown className="size-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Remove step ${index + 1}`}
                            disabledReason={steps.fields.length === 1 && "A workflow needs at least one step"}
                            onClick={() => steps.remove(index)}
                          >
                            <X className="size-4" />
                          </Button>
                        </div>
                        {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                      </Field>
                    )}
                  />
                  <Controller
                    name={`steps.${index}.task`}
                    control={form.control}
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <Textarea
                          {...field}
                          aria-label={`Task for step ${index + 1}`}
                          rows={2}
                          placeholder="Write a short plan for the request"
                          aria-invalid={fieldState.invalid}
                        />
                        {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                      </Field>
                    )}
                  />
                </div>
              ))}
              {stepsError && <FieldError errors={[stepsError]} />}
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabledReason={
                  steps.fields.length >= AI_WORKFLOW_MAX_STEPS &&
                  `A workflow can have up to ${AI_WORKFLOW_MAX_STEPS} steps`
                }
                onClick={() => steps.append({ agent: "", task: "" })}
              >
                <Plus className="size-4" />
                Add step
              </Button>
            </div>
          </>
        )}
      </FieldGroup>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" disabled={saveMutation.isPending} onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={saveMutation.isPending} disabledReason={!tool && "Choose an AI tool first"}>
          {workflow
            ? saveMutation.isPending
              ? "Saving…"
              : "Save workflow"
            : saveMutation.isPending
              ? "Creating…"
              : "Create workflow"}
        </Button>
      </div>
    </form>
  );
}

export default AiWorkflowDialog;
