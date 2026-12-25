import SectionError from "@/components/states/section-error";
import { Skeleton } from "@/components/ui/skeleton";
import SkillsHeader from "@/features/ai/skills/skills-header";
import SkillsSection from "@/features/ai/skills/skills-section";
import { useGetSkills } from "@/services/ai/ai";

function SkillsPage() {
  const skillsQuery = useGetSkills();

  return (
    <main className="space-y-4">
      <SkillsHeader skills={skillsQuery.data} description="Skills in your home folder, which every project can use." />

      {skillsQuery.isPending ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : skillsQuery.isError ? (
        <SectionError
          error={skillsQuery.error}
          fallback="Couldn't read your skills"
          onRetry={() => skillsQuery.refetch()}
        />
      ) : (
        <SkillsSection skills={skillsQuery.data} />
      )}
    </main>
  );
}

export default SkillsPage;
