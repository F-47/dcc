import { useParams } from "react-router";
import SectionError from "@/components/states/section-error";
import { Skeleton } from "@/components/ui/skeleton";
import SkillsHeader from "@/features/ai/skills/skills-header";
import SkillsSection from "@/features/ai/skills/skills-section";
import { useGetProjectAi } from "@/services/ai/ai";

function ProjectSkillsPage() {
  const { projectId = "" } = useParams();
  const aiQuery = useGetProjectAi(projectId);

  return (
    <main className="space-y-4">
      <SkillsHeader
        skills={aiQuery.data?.skills}
        description="Skills in this project's .claude, .opencode or .agents folders. Only sessions run in this project count."
        projectId={projectId}
      />

      {aiQuery.isPending ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : aiQuery.isError ? (
        <SectionError
          error={aiQuery.error}
          fallback="Couldn't read this project's skills"
          onRetry={() => aiQuery.refetch()}
        />
      ) : (
        <SkillsSection skills={aiQuery.data.skills} projectId={projectId} />
      )}
    </main>
  );
}

export default ProjectSkillsPage;
