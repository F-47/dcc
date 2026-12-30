import { AI_TOOL_NAMES, type TAiChoice, type TAiTask } from "@deveye/shared";
import SectionError from "@/components/states/section-error";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { useAiChoice } from "@/hooks/use-ai-choice";
import { useGetAiTools } from "@/services/ai/ai";
import { useGetAiDefaults, useSetAiDefault } from "@/services/ai/ai-defaults";
import { describeApiError } from "@/services/api/axios";
import AiChoicePicker from "./ai-choice-picker";

const TASKS: { task: Exclude<TAiTask, "general">; label: string }[] = [
  { task: "summary", label: "Project summaries" },
  { task: "todos", label: "Todos" },
  { task: "tests", label: "Failing tests" },
];

function AiDefaultsSection() {
  const toolsQuery = useGetAiTools();
  const defaultsQuery = useGetAiDefaults();
  const { installedTools, choice: general } = useAiChoice("general");
  const setMutation = useSetAiDefault();
  const defaults = defaultsQuery.data;
  const failedQuery = [toolsQuery, defaultsQuery].find((query) => query.isError && !query.data);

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
    <section className="bg-card space-y-4 rounded-xl border p-5">
      <div className="space-y-1">
        <h3 className="font-semibold">Default AI tool</h3>
        <p className="text-muted-foreground text-sm">
          The tool and model DevEye uses everywhere. Changes are saved right away.
        </p>
      </div>

      {failedQuery ? (
        <SectionError
          error={failedQuery.error}
          fallback="Couldn't load your AI tools."
          onRetry={() => void failedQuery.refetch()}
        />
      ) : !toolsQuery.data || !defaults ? (
        <Skeleton className="h-24" />
      ) : !general ? (
        <p className="text-muted-foreground text-sm">No AI tool is installed on this computer.</p>
      ) : (
        <>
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
                <div key={task} className="space-y-2 py-3 last:pb-0">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-medium">{label}</p>
                      {!own && (
                        <p className="text-muted-foreground text-xs">Uses the default, {AI_TOOL_NAMES[general.tool]}</p>
                      )}
                    </div>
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
        </>
      )}
    </section>
  );
}

export default AiDefaultsSection;
