import { useSearchParams } from "react-router";
import { AI_TOOL_NAMES, type TAiChoice, type TAiTask } from "@dcc/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { useAiChoice } from "@/hooks/use-ai-choice";
import { useGetAiDefaults, useSetAiDefault } from "@/services/ai/ai-defaults";
import { describeApiError } from "@/services/api/axios";
import AiChoicePicker from "./ai-choice-picker";
import AiToolIcon from "./ai-tool-icon";

const TASKS: { task: Exclude<TAiTask, "general">; label: string }[] = [
  { task: "summary", label: "Project summaries" },
  { task: "todos", label: "Todos" },
  { task: "tests", label: "Failing tests" },
];

function AiDefaultsDialog() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { data: defaults } = useGetAiDefaults();
  const { installedTools, choice: general } = useAiChoice("general");
  const setMutation = useSetAiDefault();

  if (!defaults || !general) return null;

  const save = (task: TAiTask, choice: TAiChoice | null) =>
    setMutation.mutate(
      { task, choice },
      {
        onError: (error) =>
          toast.add({
            title: "Couldn't save the default",
            description: describeApiError(error, "Something went wrong"),
            type: "error",
          }),
      },
    );

  return (
    <Dialog
      open={searchParams.has("defaults")}
      onOpenChange={(open) => setSearchParams(open ? { defaults: "open" } : {}, { replace: true })}
    >
      <DialogTrigger render={<Button variant="outline" />}>
        <AiToolIcon tool={general.tool} />
        Default: {AI_TOOL_NAMES[general.tool]}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Default AI tool</DialogTitle>
          <DialogDescription>The tool and model DCC uses everywhere. Changes are saved right away.</DialogDescription>
        </DialogHeader>

        <AiChoicePicker
          id="ai-default-general"
          tools={installedTools}
          value={general}
          onChange={(choice) => save("general", choice)}
          disabled={setMutation.isPending}
        />

        <div className="divide-y border-t">
          {TASKS.map(({ task, label }) => {
            const own = defaults[task];

            return (
              <div key={task} className="space-y-2 py-2">
                <div className="flex items-center justify-between gap-3">
                  <p className="font-medium">{label}</p>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`${label}: ${own ? "use the default" : "choose another tool"}`}
                    onClick={() => save(task, own ? null : general)}
                    disabled={setMutation.isPending}
                  >
                    {own ? "Use the default" : "Choose another"}
                  </Button>
                </div>
                {own && (
                  <AiChoicePicker
                    id={`ai-default-${task}`}
                    tools={installedTools}
                    value={own}
                    onChange={(choice) => save(task, choice)}
                    disabled={setMutation.isPending}
                  />
                )}
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export default AiDefaultsDialog;
