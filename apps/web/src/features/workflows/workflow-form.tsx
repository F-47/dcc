import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Plus, Save } from "lucide-react";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { useNavigate } from "react-router";
import { WORKFLOW_STEPS_MAX, type TWorkflow, type TWorkflowMode, type TWorkflowPayload } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
import { useGetProjects } from "@/services/projects/projects";
import { useSaveWorkflow } from "@/services/workflows";
import { EMPTY_ROW, toFormValues, workflowFormSchema, type TWorkflowFormValues } from "./workflow-form-schema";
import WorkflowRowFields from "./workflow-row-fields";

const MODE_OPTIONS: { value: TWorkflowMode; label: string; hint: string }[] = [
  { value: "SEQUENTIAL", label: "One by one", hint: "Each row waits until the one before it is ready." },
  { value: "PARALLEL", label: "All at once", hint: "Every row starts at the same time." },
];

type Props = {
  workflow?: TWorkflow;
};

function WorkflowForm({ workflow }: Props) {
  const navigate = useNavigate();
  const projectsQuery = useGetProjects({ limit: 100, offset: 0 });
  const saveMutation = useSaveWorkflow();

  const form = useForm<TWorkflowFormValues, unknown, TWorkflowPayload>({
    resolver: zodResolver(workflowFormSchema),
    defaultValues: toFormValues(workflow),
  });

  const rows = useFieldArray({ control: form.control, name: "steps" });
  const rowsError = form.formState.errors.steps?.root;

  const projectOptions = (projectsQuery.data?.items ?? []).map((project) => ({
    value: String(project.id),
    label: project.name,
  }));

  const onSubmit = (data: TWorkflowPayload) => {
    saveMutation.mutate(
      { id: workflow?.id, data },
      {
        onSuccess: () => {
          toast.add({ title: workflow ? "Workflow saved" : "Workflow created", type: "success" });
          void navigate("/workflows");
        },
        onError: (error) =>
          toast.add({
            title: "Couldn't save the workflow",
            description: describeApiError(error, "Something went wrong"),
            type: "error",
          }),
      },
    );
  };

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <FieldGroup className="grid gap-4 sm:grid-cols-2">
        <Controller
          name="name"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="workflow-name">Name</FieldLabel>
              <Input {...field} id="workflow-name" placeholder="e.g. Start my shop" aria-invalid={fieldState.invalid} />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />

        <Controller
          name="mode"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="workflow-mode">Run rows</FieldLabel>
              <Select items={MODE_OPTIONS} value={field.value} onValueChange={field.onChange}>
                <SelectTrigger id="workflow-mode" className="w-full" aria-invalid={fieldState.invalid}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MODE_OPTIONS.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldDescription className="text-xs">
                {MODE_OPTIONS.find((option) => option.value === field.value)?.hint}
              </FieldDescription>
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
      </FieldGroup>

      <div className="space-y-3">
        <div>
          <h2 className="text-sm font-medium">Rows</h2>
          <p className="text-muted-foreground text-xs">
            Each row runs a script from a project, or a command you type. Rows with no project run in your home folder
            unless you pick one.
          </p>
        </div>

        <ol className="space-y-2">
          {rows.fields.map((field, index) => (
            <WorkflowRowFields
              key={field.id}
              form={form}
              index={index}
              projectOptions={projectOptions}
              canMoveUp={index > 0}
              canMoveDown={index < rows.fields.length - 1}
              canRemove={rows.fields.length > 1}
              onMove={(to) => rows.move(index, to)}
              onRemove={() => rows.remove(index)}
            />
          ))}
        </ol>

        {rowsError && <FieldError errors={[rowsError]} />}

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabledReason={
            rows.fields.length >= WORKFLOW_STEPS_MAX && `A workflow can have up to ${WORKFLOW_STEPS_MAX} rows`
          }
          onClick={() => rows.append(EMPTY_ROW)}
        >
          <Plus className="size-4" />
          Add row
        </Button>
      </div>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" disabled={saveMutation.isPending} onClick={() => navigate("/workflows")}>
          Cancel
        </Button>
        <Button type="submit" disabled={saveMutation.isPending}>
          {saveMutation.isPending ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
          {workflow ? "Save workflow" : "Create workflow"}
        </Button>
      </div>
    </form>
  );
}

export default WorkflowForm;
