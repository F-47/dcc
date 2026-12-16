import { useParams } from "react-router";
import SectionError from "@/components/states/section-error";
import { Skeleton } from "@/components/ui/skeleton";
import SkillsSection from "@/features/ai/skills/skills-section";
import { useGetProjectAi } from "@/services/ai/ai";

function ProjectSkillsPage() {
  const { projectId = "" } = useParams();
  const aiQuery = useGetProjectAi(projectId);

  return (
    <main className="space-y-3">
      <div>
        <h2 className="font-semibold">Project skills{aiQuery.data && ` (${aiQuery.data.skills.length})`}</h2>
        <p className="text-muted-foreground text-sm">
          Skills in this project's .claude, .opencode or .agents folders. Usage counts only sessions run in this
          project.
        </p>
      </div>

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
