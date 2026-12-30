import { useState } from "react";
import { useNavigate } from "react-router";
import { AI_TOOL_NAMES, type TAiChoice } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { useAiChoice } from "@/hooks/use-ai-choice";
import { useGetAiDefaults, useSetAiDefault } from "@/services/ai/ai-defaults";
import { describeApiError } from "@/services/api/axios";
import AiChoicePicker from "./ai-choice-picker";

function DefaultToolDialog() {
  const [picked, setPicked] = useState<TAiChoice | null>(null);
  const { data: defaults } = useGetAiDefaults();
  const { installedTools, choice: firstChoice } = useAiChoice("general");
  const setMutation = useSetAiDefault();
  const navigate = useNavigate();
  const choice = picked ?? firstChoice;

  if (!choice) return null;

  const save = () =>
    setMutation.mutate(
      { task: "general", choice },
      {
        onSuccess: () =>
          toast.add({
            title: `${AI_TOOL_NAMES[choice.tool]} is your default AI tool`,
            description: "You can change it any time in Settings.",
            type: "success",
            actionProps: { children: "Change", onClick: () => void navigate("/settings") },
          }),
        onError: (error) =>
          toast.add({
            title: "Couldn't save the default",
            description: describeApiError(error, "Something went wrong"),
            type: "error",
          }),
      },
    );

  return (
    <Dialog open={defaults?.general === null && installedTools.length > 1} onOpenChange={(open) => !open && save()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Select your default AI tool</DialogTitle>
          <DialogDescription>
            DevEye uses it for summaries, todos and failing tests. You can change it later in Settings.
          </DialogDescription>
        </DialogHeader>
        <AiChoicePicker
          id="first-default-tool"
          tools={installedTools}
          value={choice}
          onChange={setPicked}
          disabled={setMutation.isPending}
        />
        <DialogFooter>
          <Button onClick={save} disabled={setMutation.isPending}>
            {setMutation.isPending ? "Saving..." : "Save default"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default DefaultToolDialog;
