import { Bot } from "lucide-react";
import { useParams } from "react-router";
import PageIntro from "@/components/page-intro";
import AgentsSection from "@/features/ai/agents/agents-section";

function AgentsPage() {
  const { projectId } = useParams<{ projectId: string }>();

  if (projectId) {
    return (
      <AgentsSection
        projectId={projectId}
        intro={
          <div>
            <h2 className="font-semibold">Subagents</h2>
            <p className="text-muted-foreground text-sm">
              Helpers your AI tools can hand a task to, each with its own instructions. These live in this project's
              folders.
            </p>
          </div>
        }
      />
    );
  }

  return (
    <main>
      <AgentsSection
        intro={
          <PageIntro
            icon={Bot}
            category="AI"
            title="Subagents"
            description="Helpers your AI tools can hand a task to, each with its own instructions. These work in every project."
          />
        }
      />
    </main>
  );
}

export default AgentsPage;
