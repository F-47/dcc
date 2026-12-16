import { FileText } from "lucide-react";
import { Link, useParams } from "react-router";
import SectionError from "@/components/states/section-error";
import { Skeleton } from "@/components/ui/skeleton";
import ProjectMemorySection from "@/features/ai/memory/project-memory-section";
import ProjectUsageSection from "@/features/ai/tools/project-usage-section";
import { useGetProjectAi } from "@/services/ai/ai";
import { toCodeUrl } from "@/utils/code-url";

function ProjectAiPage() {
  const { projectId = "" } = useParams();
  const aiQuery = useGetProjectAi(projectId);

  return (
    <main className="space-y-8">
      <ProjectUsageSection projectId={projectId} />

      <section className="space-y-3">
        <div>
          <h2 className="font-semibold">Instructions</h2>
          <p className="text-muted-foreground text-sm">Files your AI tools read before working in this project.</p>
        </div>
        {aiQuery.isPending ? (
          <Skeleton className="h-10 w-64 rounded-md" />
        ) : aiQuery.isError ? (
          <SectionError
            error={aiQuery.error}
            fallback="Couldn't read this project's AI setup"
            onRetry={() => aiQuery.refetch()}
          />
        ) : aiQuery.data.instructionFiles.length === 0 ? (
          <p className="text-muted-foreground text-sm">No CLAUDE.md or AGENTS.md in this project.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {aiQuery.data.instructionFiles.map((file) => (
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

      <ProjectMemorySection projectId={projectId} />
    </main>
  );
}

export default ProjectAiPage;
