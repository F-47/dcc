import { AI_TOOL_NAMES, type TSubagentLimit } from "@deveye/shared";
import SectionError from "@/components/states/section-error";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { useGetSubagentLimits, useSetSubagentLimit } from "@/services/ai/ai";
import { describeApiError } from "@/services/api/axios";
import AiToolIcon from "../tools/ai-tool-icon";

const AUTOMATIC = "automatic";
const LIMITS = [1, 2, 3, 4, 6, 8, 12, 16, 32, 64];

function SubagentLimitsSection() {
  const { data, isPending, error, refetch } = useGetSubagentLimits();

  return (
    <section className="space-y-4 pt-4">
      <div>
        <h2 className="text-lg font-semibold">Running at the same time</h2>
        <p className="text-muted-foreground text-sm">
          The most subagents one session can run at once, in every project. More at once finishes sooner but uses more
          tokens. New sessions pick up a change.
        </p>
      </div>
      {isPending ? (
        <Skeleton className="h-28 rounded-xl" />
      ) : !data ? (
        <SectionError error={error} fallback="Couldn't read the limits" onRetry={() => void refetch()} />
      ) : (
        <ul className="divide-y rounded-xl border">
          {data.map((limit) => (
            <SubagentLimitRow key={limit.tool} {...limit} />
          ))}
        </ul>
      )}
    </section>
  );
}

function SubagentLimitRow({ tool, path, limit, unreadable }: TSubagentLimit) {
  const setMutation = useSetSubagentLimit();
  const name = AI_TOOL_NAMES[tool];
  const choices = limit && !LIMITS.includes(limit) ? [...LIMITS, limit].sort((a, b) => a - b) : LIMITS;

  const save = (value: string | null) =>
    value &&
    setMutation.mutate(
      { tool, limit: value === AUTOMATIC ? null : Number(value) },
      {
        onError: (saveError) =>
          toast.add({
            title: `Couldn't change the limit for ${name}`,
            description: describeApiError(saveError, "Something went wrong"),
            type: "error",
          }),
      },
    );

  return (
    <li className="flex flex-wrap items-center justify-between gap-4 p-4">
      <div className="min-w-0 space-y-1">
        <p className="flex items-center gap-2 font-medium">
          <AiToolIcon tool={tool} />
          {name}
        </p>
        <p className="text-muted-foreground font-mono text-xs break-all">{path}</p>
        {unreadable && <p className="text-destructive text-sm">This file has a syntax error. Fix it by hand first.</p>}
      </div>
      <Select
        value={limit ? String(limit) : AUTOMATIC}
        onValueChange={save}
        disabled={unreadable || setMutation.isPending}
      >
        <SelectTrigger className="w-40" aria-label={`Subagents at the same time in ${name}`}>
          <SelectValue>{(chosen: string) => (chosen === AUTOMATIC ? "Automatic" : `Up to ${chosen}`)}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={AUTOMATIC}>Automatic</SelectItem>
          {choices.map((choice) => (
            <SelectItem key={choice} value={String(choice)}>
              Up to {choice}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </li>
  );
}

export default SubagentLimitsSection;
