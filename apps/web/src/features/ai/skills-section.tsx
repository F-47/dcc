import { RefreshCw } from "lucide-react";
import { useState } from "react";
import type { TSkill } from "@dcc/shared";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useGetSkillUsage, useRefreshSkillUsage } from "@/services/ai";
import { describeApiError } from "@/services/axios";
import { formatDate } from "@/utils/date";
import SkillSheet from "./skill-sheet";
import SkillsSyncDialog from "./skills-sync-dialog";
import SkillsTable from "./skills-table";

type Props = {
  skills: TSkill[];
  projectId?: string;
};

function SkillsSection({ skills, projectId }: Props) {
  const [selected, setSelected] = useState<TSkill | null>(null);
  const usageQuery = useGetSkillUsage(projectId);
  const refreshMutation = useRefreshSkillUsage(projectId);
  const historySince = usageQuery.data?.historySince;

  const refresh = () =>
    refreshMutation.mutate(undefined, {
      onError: (error) =>
        toast.add({
          title: "Couldn't count skill usage",
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-muted-foreground text-xs">
          {usageQuery.isError
            ? "Couldn't count skill usage."
            : historySince
              ? `Usage from Claude Code, OpenCode and Codex history since ${formatDate(historySince, "date")}.`
              : usageQuery.data
                ? "No AI tool history found on this computer."
                : "Counting usage from your AI tools' history…"}
        </p>
        <div className="flex gap-2">
          <SkillsSyncDialog projectId={projectId} />
          <Button variant="outline" size="sm" onClick={refresh} disabled={refreshMutation.isPending}>
            <RefreshCw className={refreshMutation.isPending ? "size-4 animate-spin" : "size-4"} />
            Recount usage
          </Button>
        </div>
      </div>

      <SkillsTable skills={skills} usage={usageQuery.data} onSelect={setSelected} />
      <SkillSheet skill={selected} projectId={projectId} usage={usageQuery.data} onClose={() => setSelected(null)} />
    </div>
  );
}

export default SkillsSection;
