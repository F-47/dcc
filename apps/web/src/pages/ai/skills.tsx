import { Sparkles } from "lucide-react";
import PageIntro from "@/components/page-intro";
import SectionError from "@/components/states/section-error";
import { Skeleton } from "@/components/ui/skeleton";
import SkillsSection from "@/features/ai/skills/skills-section";
import { useGetSkills } from "@/services/ai/ai";

function SkillsPage() {
  const skillsQuery = useGetSkills();

  return (
    <main className="space-y-8">
      <PageIntro
        icon={Sparkles}
        category="AI"
        title={skillsQuery.data ? `Skills (${skillsQuery.data.length})` : "Skills"}
        description="Skills installed in your home folder, so every project can use them. Each one is listed once, with the tools that can use it."
      />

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
