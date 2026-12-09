import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDown, ArrowUp, Plus, X } from "lucide-react";
import { Controller, useFieldArray, useForm, useWatch } from "react-hook-form";
import {
  AI_TOOL_NAMES,
  AI_WORKFLOW_MAX_STEPS,
  AI_WORKFLOW_TOOLS,
  aiWorkflowCreateSchema,
  type TAiWorkflowCreate,
  type TAiWorkflowTool,
} from "@dcc/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { useCreateAiWorkflow } from "@/services/ai-workflows";
import { describeApiError } from "@/services/axios";
import AiToolSelect from "../tools/ai-tool-select";
import SubagentSelect from "./subagent-select";
import { useToolSubagentNames } from "./use-tool-subagents";
import { workflowCommand } from "./workflow-command";

type Props = {
  projectId?: string;
  isOpen: boolean;
  onClose: () => void;
};

function AiWorkflowCreateDialog({ projectId, isOpen, onClose }: Props) {
  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>New AI workflow</DialogTitle>
          <DialogDescription>
            Steps run in order, each handed to one of the tool's subagents. dcc saves it as a command for that tool
            {projectId ? " inside this project" : " in your home folder"}.
          </DialogDescription>
        </DialogHeader>

        {isOpen && <AiWorkflowCreateForm projectId={projectId} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function AiWorkflowCreateForm({ projectId, onClose }: Pick<Props, "projectId" | "onClose">) {
  const createMutation = useCreateAiWorkflow(projectId);
  const form = useForm<TAiWorkflowCreate>({
    resolver: zodResolver(aiWorkflowCreateSchema),
    defaultValues: { tool: undefined, name: "", description: "", steps: [{ agent: "", task: "" }] },
  });
  const tool = useWatch({ control: form.control, name: "tool" }) ?? null;
  const subagents = useToolSubagentNames(tool, projectId);
  const steps = useFieldArray({ control: form.control, name: "steps" });
  const errors = form.formState.errors;

  const chooseTool = (next: TAiWorkflowTool | null, onChange: (tool: TAiWorkflowTool | null) => void) => {
    onChange(next);
    form.getValues("steps").forEach((_, index) => form.setValue(`steps.${index}.agent`, ""));
  };

  const onSubmit = (workflow: TAiWorkflowCreate) =>
    createMutation.mutate(workflow, {
      onSuccess: (created) => {
        const command = workflowCommand(created.tool, created.name);
        toast.add({
          title: `Created ${command}`,
          description: `Run it in ${AI_TOOL_NAMES[created.tool]} with ${command} and what to work on.`,
          type: "success",
        });
        onClose();
      },
      onError: (error) =>
        toast.add({
          title: "Couldn't create the workflow",
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4">
      <Field>
        <FieldLabel htmlFor="workflow-tool">AI tool</FieldLabel>
        <Controller
          name="tool"
          control={form.control}
          render={({ field }) => (
            <AiToolSelect
              id="workflow-tool"
              tools={AI_WORKFLOW_TOOLS}
              value={field.value ?? null}
              onChange={(next) => chooseTool(next, field.onChange)}
              invalid={Boolean(errors.tool)}
            />
          )}
        />
        {errors.tool && <FieldError errors={[errors.tool]} />}
      </Field>

      {tool && (
        <>
          <Field>
            <FieldLabel htmlFor="workflow-name">Name</FieldLabel>
            <Input
              id="workflow-name"
              placeholder="feature"
              {...form.register("name")}
              aria-invalid={Boolean(errors.name)}
            />
            <FieldDescription>
              You run it as {workflowCommand(tool, "name")} in {AI_TOOL_NAMES[tool]}.
            </FieldDescription>
            {errors.name && <FieldError errors={[errors.name]} />}
          </Field>

          <Field>
            <FieldLabel htmlFor="workflow-description">What it's for</FieldLabel>
            <Input
              id="workflow-description"
              placeholder="Plan, build and review a feature"
              {...form.register("description")}
              aria-invalid={Boolean(errors.description)}
            />
            {errors.description && <FieldError errors={[errors.description]} />}
          </Field>

          <div className="space-y-3">
            <p className="text-sm font-medium">Steps</p>
            {steps.fields.map((step, index) => {
              const stepErrors = errors.steps?.[index];
              return (
                <div key={step.id} className="space-y-2 rounded-lg border p-3">
                  <div className="flex items-center gap-2">
                    <span className="text-muted-foreground w-5 text-sm tabular-nums">{index + 1}.</span>
                    <Controller
                      name={`steps.${index}.agent`}
                      control={form.control}
                      render={({ field }) => (
                        <SubagentSelect
                          label={`Subagent for step ${index + 1}`}
                          names={subagents.names}
                          isPending={subagents.isPending}
                          value={field.value}
                          onChange={field.onChange}
                          invalid={Boolean(stepErrors?.agent)}
                        />
                      )}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Move step ${index + 1} up`}
                      disabled={index === 0}
                      onClick={() => steps.move(index, index - 1)}
                    >
                      <ArrowUp className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Move step ${index + 1} down`}
                      disabled={index === steps.fields.length - 1}
                      onClick={() => steps.move(index, index + 1)}
                    >
                      <ArrowDown className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Remove step ${index + 1}`}
                      disabled={steps.fields.length === 1}
                      onClick={() => steps.remove(index)}
                    >
                      <X className="size-4" />
                    </Button>
                  </div>
                  <Textarea
                    aria-label={`Task for step ${index + 1}`}
                    rows={2}
                    placeholder="Write a short plan for the request"
                    {...form.register(`steps.${index}.task`)}
                    aria-invalid={Boolean(stepErrors?.task)}
                  />
                  {stepErrors?.agent && <FieldError errors={[stepErrors.agent]} />}
                  {stepErrors?.task && <FieldError errors={[stepErrors.task]} />}
                </div>
              );
            })}
            {errors.steps?.root && <FieldError errors={[errors.steps.root]} />}
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={steps.fields.length >= AI_WORKFLOW_MAX_STEPS}
              onClick={() => steps.append({ agent: "", task: "" })}
            >
              <Plus className="size-4" />
              Add step
            </Button>
          </div>
        </>
      )}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" disabled={createMutation.isPending} onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={!tool || createMutation.isPending}>
          {createMutation.isPending ? "Creating…" : "Create workflow"}
        </Button>
      </div>
    </form>
  );
}

export default AiWorkflowCreateDialog;
