import { useState } from "react";
import { AI_TOOL_NAMES, type TAiToolId, type TSubagent } from "@dcc/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { useCopySubagent, useGetSubagentModels } from "@/services/ai";
import { describeApiError } from "@/services/axios";
import AiToolSelect from "../tools/ai-tool-select";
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
            dcc copies its description and instructions into the other tool's format. Only the model is new.
          </DialogDescription>
        </DialogHeader>

        {isOpen && <SubagentCopyForm agent={agent} projectId={projectId} onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function SubagentCopyForm({ agent, projectId, onClose }: Omit<Props, "isOpen">) {
  const missingTools = missingToolsOf(agent);
  const [tool, setTool] = useState<TAiToolId | null>(missingTools.length === 1 ? missingTools[0] : null);
  const [model, setModel] = useState<string | null>(null);
  const modelsQuery = useGetSubagentModels();
  const copyMutation = useCopySubagent(agent.id, projectId);

  const chooseTool = (next: TAiToolId | null) => {
    setTool(next);
    setModel(null);
  };

  const copy = (target: TAiToolId) =>
    copyMutation.mutate(
      { tool: target, model },
      {
        onSuccess: () => {
          toast.add({ title: `Added ${agent.name} to ${AI_TOOL_NAMES[target]}`, type: "success" });
          onClose();
        },
        onError: (error) =>
          toast.add({
            title: `Couldn't add ${agent.name}`,
            description: describeApiError(error, "Something went wrong"),
            type: "error",
          }),
      },
    );

  return (
    <form
      noValidate
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (tool) copy(tool);
      }}
    >
      <Field>
        <FieldLabel htmlFor="copy-agent-tool">AI tool</FieldLabel>
        <AiToolSelect id="copy-agent-tool" tools={missingTools} value={tool} onChange={chooseTool} />
      </Field>

      {tool && (
        <SubagentModelField
          options={modelsQuery.data?.[tool]}
          isError={modelsQuery.isError}
          value={model}
          onChange={setModel}
        />
      )}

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
