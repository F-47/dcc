import { useState } from "react";
import { AI_TOOL_IDS, AI_TOOL_NAMES } from "@dcc/shared";
import SectionError from "@/components/states/section-error";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetAiUsage } from "@/services/ai/ai";
import AiToolIcon from "./ai-tool-icon";
import AiToolUsage from "./ai-tool-usage";
import UsageDaysSwitch from "./usage-days-switch";

type Props = {
  projectId: string;
};

function ProjectUsageSection({ projectId }: Props) {
  const [days, setDays] = useState<number>(30);
  const usageQuery = useGetAiUsage(days, projectId);

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-semibold">Usage</h2>
          <p className="text-muted-foreground text-sm">Only sessions started inside this project's folder.</p>
        </div>
        <UsageDaysSwitch days={days} onChange={setDays} />
      </div>

      {usageQuery.isPending ? (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {AI_TOOL_IDS.map((id) => (
            <Skeleton key={id} className="h-40 rounded-xl" />
          ))}
        </div>
      ) : usageQuery.isError ? (
        <SectionError error={usageQuery.error} fallback="Couldn't read AI usage" onRetry={() => usageQuery.refetch()} />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {usageQuery.data.tools.map((usage) => (
            <Card key={usage.tool} className="gap-3 p-4">
              <div className="flex items-center gap-2">
                <AiToolIcon tool={usage.tool} />
                <p className="font-medium">{AI_TOOL_NAMES[usage.tool]}</p>
              </div>
              <AiToolUsage usage={usage} days={days} since={usageQuery.data.since} />
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}

export default ProjectUsageSection;
