import { Bot } from "lucide-react";
import type { TSkill } from "@deveye/shared";
import EmptyState from "@/components/states/empty-state";
import { useGetSkillUsage } from "@/services/ai/ai";
import SkillsTable from "./skills-table";

type Props = {
  skills: TSkill[];
  projectId?: string;
};

function SkillsSection({ skills, projectId }: Props) {
  const usageQuery = useGetSkillUsage(projectId);

  if (skills.length === 0) {
    return (
      <EmptyState
        icon={Bot}
        title={projectId ? "No project skills" : "No skills yet"}
        description="Install one from the skills.sh registry, or add it yourself under .claude/skills, .opencode/skills or .agents/skills."
      />
    );
  }

  return <SkillsTable skills={skills} projectId={projectId} usage={usageQuery.data} />;
}

export default SkillsSection;
