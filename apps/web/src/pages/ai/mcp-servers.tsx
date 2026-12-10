import { Plug } from "lucide-react";
import { useParams } from "react-router";
import PageIntro from "@/components/page-intro";
import McpServersSection from "@/features/ai/mcp/mcp-servers-section";

function McpServersPage() {
  const { projectId } = useParams<{ projectId: string }>();

  if (projectId) {
    return (
      <McpServersSection
        projectId={projectId}
        intro={
          <div>
            <h2 className="font-semibold">MCP servers</h2>
            <p className="text-muted-foreground text-sm">
              Servers that give your AI tools extra abilities in this project only. Env vars and headers show by name
              only.
            </p>
          </div>
        }
      />
    );
  }

  return (
    <main className="space-y-3">
      <McpServersSection
        intro={
          <PageIntro
            icon={Plug}
            category="AI"
            title="MCP servers"
            description="Servers that give your AI tools extra abilities in every project, and which tools have each one. Env vars and headers show by name only."
          />
        }
      />
      <p className="text-muted-foreground text-xs">
        claude.ai connectors are the ones Claude Code has ever connected, so one you removed on claude.ai can still show
        here. Servers an app adds to a single session aren't in any config file, so they don't show.
      </p>
    </main>
  );
}

export default McpServersPage;
