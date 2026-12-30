import { AI_TOOL_IDS, type TAiToolId } from "@deveye/shared";
import SectionError from "@/components/states/section-error";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetAiTools, useGetAiUsage } from "@/services/ai/ai";
import AiToolCard from "./ai-tool-card";
import AiToolUsage from "./ai-tool-usage";
import { useStartToolInstall } from "./use-start-tool-install";

type Props = {
  days: number;
};

function AiToolsSection({ days }: Props) {
  const toolsQuery = useGetAiTools();
  const usageQuery = useGetAiUsage(days);
  const { install, installingId } = useStartToolInstall();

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
              installing={installingId === tool.id}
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
