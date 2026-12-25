import { Bot, FileText } from "lucide-react";
import { useState } from "react";
import { Link, useParams } from "react-router";
import PageIntro from "@/components/page-intro";
import SectionError from "@/components/states/section-error";
import { Skeleton } from "@/components/ui/skeleton";
import ProjectMemorySection from "@/features/ai/memory/project-memory-section";
import ProjectUsageSection from "@/features/ai/tools/project-usage-section";
import UsageDaysSwitch from "@/features/ai/tools/usage-days-switch";
import { useGetProjectAi } from "@/services/ai/ai";
import { toCodeUrl } from "@/utils/code-url";

function ProjectAiPage() {
  const { projectId = "" } = useParams();
  const [usageDays, setUsageDays] = useState(30);
  const aiQuery = useGetProjectAi(projectId);

  return (
    <main className="space-y-4 [&>section~section]:pt-4">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <PageIntro
          icon={Bot}
          category="AI"
          title="AI overview"
          description="What your AI tools use, read and remember. Usage counts only sessions started in this project's folder."
        />
        <UsageDaysSwitch days={usageDays} onChange={setUsageDays} />
      </div>
      <ProjectUsageSection projectId={projectId} days={usageDays} />

      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold">Instructions</h2>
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
