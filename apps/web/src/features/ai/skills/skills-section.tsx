import { Bot, RefreshCw } from "lucide-react";
import type { TSkill } from "@dcc/shared";
import EmptyState from "@/components/states/empty-state";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useGetSkillUsage, useRefreshSkillUsage } from "@/services/ai/ai";
import { describeApiError } from "@/services/api/axios";
import { formatDate } from "@/utils/date";
import SkillInstallDialog from "./install/skill-install-dialog";
import SkillsSyncDialog from "./install/skills-sync-dialog";
import SkillsTable from "./skills-table";

type Props = {
  skills: TSkill[];
  projectId?: string;
};

function SkillsSection({ skills, projectId }: Props) {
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
        <div className="flex flex-wrap gap-2">
          <SkillInstallDialog installed={skills} projectId={projectId} />
          <SkillsSyncDialog projectId={projectId} />
          <Button variant="outline" size="sm" onClick={refresh} disabled={refreshMutation.isPending}>
            <RefreshCw className={refreshMutation.isPending ? "size-4 animate-spin" : "size-4"} />
            Recount usage
          </Button>
        </div>
      </div>

      {skills.length === 0 ? (
        <EmptyState
          icon={Bot}
          title={projectId ? "No project skills" : "No skills yet"}
          description="Install one from the skills.sh registry, or add it yourself under .claude/skills, .opencode/skills or .agents/skills."
        />
      ) : (
        <SkillsTable skills={skills} projectId={projectId} usage={usageQuery.data} />
      )}
    </div>
  );
}

export default SkillsSection;
