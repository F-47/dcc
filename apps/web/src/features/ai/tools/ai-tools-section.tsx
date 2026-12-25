import { AI_TOOL_IDS, type TAiToolId } from "@dcc/shared";
import SectionError from "@/components/states/section-error";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { useGetAiTools, useGetAiUsage, useInstallAiTool } from "@/services/ai/ai";
import { describeApiError } from "@/services/api/axios";
import AiToolCard from "./ai-tool-card";
import AiToolUsage from "./ai-tool-usage";

type Props = {
  days: number;
};

function AiToolsSection({ days }: Props) {
  const toolsQuery = useGetAiTools();
  const usageQuery = useGetAiUsage(days);
  const installMutation = useInstallAiTool();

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

  const usageOf = (id: TAiToolId) => usageQuery.data?.tools.find((item) => item.tool === id);

  const usageBody = (id: TAiToolId) => {
    if (usageQuery.isPending) return <Skeleton className="h-20 rounded-lg" />;
    if (usageQuery.isError) return <p className="text-muted-foreground text-sm">Couldn't read usage.</p>;

    const usage = usageOf(id);
    return usage && <AiToolUsage usage={usage} days={days} since={usageQuery.data.since} />;
  };

  return (
    <section aria-label="Tools">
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
