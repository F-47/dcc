import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm, useWatch } from "react-hook-form";
import { AI_TOOL_IDS, AI_TOOL_NAMES, subagentCreateSchema, type TSubagentCreate } from "@dcc/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { useCreateSubagent, useGetSubagentModels } from "@/services/ai";
import { describeApiError } from "@/services/axios";
import AiToolSelect from "../tools/ai-tool-select";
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
            dcc writes it in each tool's own format{projectId ? " inside this project" : " in your home folder"}. Pick
            the tool first; the rest of the form follows its options.
          </DialogDescription>
        </DialogHeader>

        {isOpen && <SubagentCreateForm projectId={projectId} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function SubagentCreateForm({ projectId, onClose }: Pick<Props, "projectId" | "onClose">) {
  const createMutation = useCreateSubagent(projectId);
  const form = useForm<TSubagentCreate>({
    resolver: zodResolver(subagentCreateSchema),
    defaultValues: { tool: undefined, model: null, name: "", description: "", instructions: "" },
  });
  const modelsQuery = useGetSubagentModels();
  const tool = useWatch({ control: form.control, name: "tool" });
  const errors = form.formState.errors;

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
      <Field>
        <FieldLabel htmlFor="agent-tool">AI tool</FieldLabel>
        <Controller
          name="tool"
          control={form.control}
          render={({ field }) => (
            <AiToolSelect
              id="agent-tool"
              tools={AI_TOOL_IDS}
              value={field.value ?? null}
              onChange={(next) => {
                field.onChange(next);
                form.setValue("model", null);
              }}
              invalid={Boolean(errors.tool)}
            />
          )}
        />
        {errors.tool && <FieldError errors={[errors.tool]} />}
      </Field>

      {tool && (
        <>
          <Controller
            name="model"
            control={form.control}
            render={({ field }) => (
              <SubagentModelField
                options={modelsQuery.data?.[tool]}
                isError={modelsQuery.isError}
                value={field.value}
                onChange={field.onChange}
              />
            )}
          />

          <Field>
            <FieldLabel htmlFor="agent-name">Name</FieldLabel>
            <Input
              id="agent-name"
              placeholder="code-reviewer"
              {...form.register("name")}
              aria-invalid={Boolean(errors.name)}
            />
            {errors.name && <FieldError errors={[errors.name]} />}
          </Field>

          <Field>
            <FieldLabel htmlFor="agent-description">When to use it</FieldLabel>
            <Input
              id="agent-description"
              placeholder="Reviews a diff for bugs before it's committed"
              {...form.register("description")}
              aria-invalid={Boolean(errors.description)}
            />
            <FieldDescription>The main agent reads this to decide when to hand a task over.</FieldDescription>
            {errors.description && <FieldError errors={[errors.description]} />}
          </Field>

          <Field>
            <FieldLabel htmlFor="agent-instructions">Instructions</FieldLabel>
            <Textarea
              id="agent-instructions"
              rows={8}
              className="font-mono text-xs"
              placeholder="You review code changes. Look for bugs first, then risky patterns…"
              {...form.register("instructions")}
              aria-invalid={Boolean(errors.instructions)}
            />
            {errors.instructions && <FieldError errors={[errors.instructions]} />}
          </Field>
        </>
      )}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" disabled={createMutation.isPending} onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={!tool || createMutation.isPending}>
          {createMutation.isPending ? "Creating…" : "Create subagent"}
        </Button>
      </div>
    </form>
  );
}

export default SubagentCreateDialog;
