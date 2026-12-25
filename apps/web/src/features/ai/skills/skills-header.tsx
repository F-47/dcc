import { RefreshCw, Sparkles } from "lucide-react";
import type { TSkill } from "@dcc/shared";
import PageIntro from "@/components/page-intro";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { useGetSkillUsage, useRefreshSkillUsage } from "@/services/ai/ai";
import { describeApiError } from "@/services/api/axios";
import { formatDate } from "@/utils/date";
import SkillInstallDialog from "./install/skill-install-dialog";
import SkillsSyncDialog from "./install/skills-sync-dialog";

type Props = {
  skills: TSkill[] | undefined;
  description: string;
  projectId?: string;
};

function SkillsHeader({ skills, description, projectId }: Props) {
  const usageQuery = useGetSkillUsage(projectId);
  const refreshMutation = useRefreshSkillUsage(projectId);
  const historySince = usageQuery.data?.historySince;

  const usageNote = usageQuery.isError
    ? "Couldn't count skill usage."
    : historySince
      ? `Usage is counted since ${formatDate(historySince, "date")}.`
      : usageQuery.data
        ? "No AI tool history found on this computer."
        : "Counting usage…";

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
    <div className="flex flex-col items-start justify-between gap-4 xl:flex-row xl:items-end">
      <PageIntro
        icon={Sparkles}
        category="AI"
        title={skills ? `Skills (${skills.length})` : "Skills"}
        description={`${description} ${usageNote}`}
      />
      {skills && (
        <div className="flex shrink-0 flex-wrap gap-2">
          <SkillInstallDialog installed={skills} projectId={projectId} />
          <SkillsSyncDialog projectId={projectId} />
          <Button variant="outline" size="sm" onClick={refresh} disabled={refreshMutation.isPending}>
            <RefreshCw className={refreshMutation.isPending ? "size-4 animate-spin" : "size-4"} />
            Recount usage
          </Button>
        </div>
      )}
    </div>
  );
}

export default SkillsHeader;
