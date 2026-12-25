import { ArrowLeft, ArrowLeftRight, Sparkles } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router";
import PageIntro from "@/components/page-intro";
import SectionError from "@/components/states/section-error";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { describeSyncResult, missingTools, toolNames } from "@/features/ai/skills/install/skill-sync-label";
import SkillDetails from "@/features/ai/skills/skill-details";
import SkillRemoveButton from "@/features/ai/skills/skill-remove-button";
import SkillText from "@/features/ai/skills/skill-text";
import { useGetSkill, useGetSkillUsage, useSyncSkills } from "@/services/ai/ai";
import { describeApiError } from "@/services/api/axios";

function SkillPage() {
  const { projectId, skillId = "" } = useParams<{ projectId: string; skillId: string }>();
  const navigate = useNavigate();
  const skillQuery = useGetSkill(skillId, projectId);
  const usageQuery = useGetSkillUsage(projectId);
  const syncMutation = useSyncSkills(projectId);
  const backUrl = projectId ? `/projects/${projectId}/ai/skills` : "/ai/skills";

  if (skillQuery.isPending) {
    return (
      <main className="space-y-4">
        <Skeleton className="h-20 rounded-xl" />
        <Skeleton className="h-96 rounded-xl" />
      </main>
    );
  }

  if (skillQuery.isError) {
    return (
      <SectionError error={skillQuery.error} fallback="Couldn't read this skill" onRetry={() => skillQuery.refetch()} />
    );
  }

  const skill = skillQuery.data;
  const missing = missingTools(skill);

  const sync = () =>
    syncMutation.mutate(skill.id, {
      onSuccess: (result) =>
        toast.add({ title: "Skill synced", description: describeSyncResult(result), type: "success" }),
      onError: (error) =>
        toast.add({
          title: "Couldn't sync this skill",
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  return (
    <main className="space-y-4">
      <Button variant="outline" nativeButton={false} render={<Link to={backUrl} />}>
        <ArrowLeft className="size-4" />
        {projectId ? "Project skills" : "Skills"}
      </Button>
      <div className="flex flex-col items-start justify-between gap-4 lg:flex-row lg:items-end">
        <PageIntro
          icon={Sparkles}
          category={projectId ? "Project skill" : "Global skill"}
          title={skill.name}
          description={skill.description ?? "No description in its SKILL.md."}
        />
        <div className="flex shrink-0 flex-wrap gap-2">
          {missing.length > 0 && (
            <Button size="sm" onClick={sync} disabled={syncMutation.isPending}>
              <ArrowLeftRight className="size-4" />
              Make available to {toolNames(missing)}
            </Button>
          )}
          <SkillRemoveButton skill={skill} projectId={projectId} onRemoved={() => navigate(backUrl)} />
        </div>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[1fr_20rem]">
        <section className="bg-card min-w-0 rounded-xl border lg:order-first">
          <h2 className="border-b px-4 py-2 font-mono text-xs">SKILL.md</h2>
          <SkillText text={skill.content} />
        </section>
        <aside className="order-first lg:order-last">
          <SkillDetails skill={skill} projectId={projectId} usage={usageQuery.data} />
        </aside>
      </div>
    </main>
  );
}

export default SkillPage;
