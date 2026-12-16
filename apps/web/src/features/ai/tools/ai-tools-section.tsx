import { BellRing, RefreshCw } from "lucide-react";
import { useState } from "react";
import { AI_TOOL_IDS, AI_TOOL_NAMES, type TAiToolId } from "@dcc/shared";
import SectionError from "@/components/states/section-error";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { useGetAiTools, useGetAiUsage, useInstallAiTool } from "@/services/ai/ai";
import { useGetAlertHooks, useInstallAlertHooks, useIsChangingAlertHooks } from "@/services/ai/ai-terminals";
import { describeApiError } from "@/services/api/axios";
import AiToolCard from "./ai-tool-card";
import AiToolUsage from "./ai-tool-usage";
import { alertSetupToast } from "./alert-setup-toast";
import UsageDaysSwitch from "./usage-days-switch";

function AiToolsSection() {
  const [days, setDays] = useState<number>(30);
  const toolsQuery = useGetAiTools();
  const usageQuery = useGetAiUsage(days);
  const installMutation = useInstallAiTool();
  const hooksQuery = useGetAlertHooks();
  const alertsMutation = useInstallAlertHooks();
  const isChangingAlerts = useIsChangingAlertHooks();

  const install = (id: TAiToolId) =>
    installMutation.mutate(id, {
      onSuccess: () =>
        toast.add({
          title: "Install started in a terminal window",
          description: "When it finishes, come back here and the card updates.",
          type: "success",
        }),
      onError: (error) =>
        toast.add({
          title: "Couldn't start the install",
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  const missingAlerts = (toolsQuery.data ?? [])
    .filter((tool) => tool.installed)
    .map((tool) => tool.id)
    .filter((id) => hooksQuery.data?.[id].isOn === false);

  const usageOf = (id: TAiToolId) => usageQuery.data?.tools.find((item) => item.tool === id);

  const usageBody = (id: TAiToolId) => {
    if (usageQuery.isPending) return <Skeleton className="h-20 rounded-lg" />;
    if (usageQuery.isError) return <p className="text-muted-foreground text-sm">Couldn't read usage.</p>;

    const usage = usageOf(id);
    return usage && <AiToolUsage usage={usage} days={days} since={usageQuery.data.since} />;
  };

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-semibold">Tools</h2>
          <p className="text-muted-foreground text-sm">
            Usage is read from each tool's history on this computer. Cost is shown only where the tool records it.
          </p>
        </div>
        <div className="flex items-center gap-1">
          {missingAlerts.length > 0 && (
            <Button
              variant="outline"
              size="sm"
              title={`Add the alert hook to ${missingAlerts.map((id) => AI_TOOL_NAMES[id]).join(", ")}`}
              onClick={() => alertsMutation.mutate(missingAlerts, alertSetupToast(missingAlerts))}
              disabled={isChangingAlerts}
            >
              <BellRing className="size-4" />
              Set up all alerts
            </Button>
          )}
          <UsageDaysSwitch days={days} onChange={setDays} />
          <Button variant="ghost" size="sm" onClick={() => toolsQuery.refetch()} disabled={toolsQuery.isFetching}>
            <RefreshCw className={toolsQuery.isFetching ? "size-4 animate-spin" : "size-4"} />
            Check again
          </Button>
        </div>
      </div>

      {toolsQuery.isPending ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {AI_TOOL_IDS.map((id) => (
            <Skeleton key={id} className="h-64 rounded-xl" />
          ))}
        </div>
      ) : toolsQuery.isError ? (
        <SectionError
          error={toolsQuery.error}
          fallback="Couldn't check your AI tools"
          onRetry={() => toolsQuery.refetch()}
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {toolsQuery.data.map((tool) => (
            <AiToolCard
              key={tool.id}
              tool={tool}
              plan={usageOf(tool.id)?.plan ?? null}
              installing={installMutation.isPending && installMutation.variables === tool.id}
              onInstall={() => install(tool.id)}
            >
              {usageBody(tool.id)}
            </AiToolCard>
          ))}
        </div>
      )}
    </section>
  );
}

export default AiToolsSection;
