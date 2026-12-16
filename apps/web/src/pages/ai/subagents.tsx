import { Bot } from "lucide-react";
import { useParams } from "react-router";
import PageIntro from "@/components/page-intro";
import SubagentsSection from "@/features/ai/subagents/subagents-section";

function SubagentsPage() {
  const { projectId } = useParams<{ projectId: string }>();

  if (projectId) {
    return (
      <SubagentsSection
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
      <SubagentsSection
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

export default SubagentsPage;
