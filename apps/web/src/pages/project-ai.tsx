import { Bot, FileText } from "lucide-react";
import { Link, useParams } from "react-router";
import EmptyState from "@/components/states/empty-state";
import SectionError from "@/components/states/section-error";
import { Skeleton } from "@/components/ui/skeleton";
import SkillsSection from "@/features/ai/skills-section";
import { useGetProjectAi } from "@/services/ai";
import { toCodeUrl } from "@/utils/code-url";

function ProjectAiPage() {
  const { projectId = "" } = useParams();
  const aiQuery = useGetProjectAi(projectId);

  if (aiQuery.isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-20 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    );
  }

  if (aiQuery.isError) {
    return (
      <SectionError
        error={aiQuery.error}
        fallback="Couldn't read this project's AI setup"
        onRetry={() => aiQuery.refetch()}
      />
    );
  }

  const { instructionFiles, skills } = aiQuery.data;

  return (
    <main className="space-y-8">
      <section className="space-y-3">
        <div>
          <h2 className="font-semibold">Instructions</h2>
          <p className="text-muted-foreground text-sm">Files your AI tools read before working in this project.</p>
        </div>
        {instructionFiles.length === 0 ? (
          <p className="text-muted-foreground text-sm">No CLAUDE.md or AGENTS.md in this project.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {instructionFiles.map((file) => (
              <Link
                key={file}
                to={toCodeUrl(projectId, file)}
                className="hover:bg-muted inline-flex items-center gap-2 rounded-md border px-3 py-2 font-mono text-sm"
              >
                <FileText className="text-muted-foreground size-4" />
                {file}
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="font-semibold">Project skills</h2>
          <p className="text-muted-foreground text-sm">
            Skills in this project's .claude, .opencode or .agents folders. Usage counts only sessions run in this
            project.
          </p>
        </div>
        {skills.length === 0 ? (
          <EmptyState
            icon={Bot}
            title="No project skills"
            description="Add a skill under .claude/skills, .opencode/skills or .agents/skills to see it here."
          />
        ) : (
          <SkillsSection skills={skills} projectId={projectId} />
        )}
      </section>
    </main>
  );
}

export default ProjectAiPage;
