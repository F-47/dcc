import { Workflow } from "lucide-react";
import { useParams } from "react-router";
import PageIntro from "@/components/page-intro";
import AiWorkflowsSection from "@/features/ai/workflows/ai-workflows-section";

function AiWorkflowsPage() {
  const { projectId } = useParams<{ projectId: string }>();

  if (projectId) {
    return (
      <AiWorkflowsSection
        projectId={projectId}
        intro={
          <div>
            <h2 className="font-semibold">AI workflows</h2>
            <p className="text-muted-foreground text-sm">
              Steps handed to subagents in order, for Claude Code, OpenCode or Codex. These live in this project's
              folder.
            </p>
          </div>
        }
      />
    );
  }

  return (
    <main>
      <AiWorkflowsSection
        intro={
          <PageIntro
            icon={Workflow}
            category="AI"
            title="AI workflows"
            description="Steps handed to subagents in order and run with one command, for Claude Code, OpenCode or Codex. These work in every project."
          />
        }
      />
    </main>
  );
}

export default AiWorkflowsPage;
