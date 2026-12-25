import { Bot, Settings } from "lucide-react";
import { Link } from "react-router";
import PageIntro from "@/components/page-intro";
import { Button } from "@/components/ui/button";
import GlobalInstructionsSection from "@/features/ai/memory/global-instructions-section";
import AiToolsSection from "@/features/ai/tools/ai-tools-section";

function AiPage() {
  return (
    <main className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageIntro
          icon={Bot}
          category="AI"
          title="AI tools"
          description="The AI coding tools on this computer, and how much you use them."
        />
        <Button variant="outline" nativeButton={false} render={<Link to="/settings" />}>
          <Settings />
          Default AI tool
        </Button>
      </div>

      <AiToolsSection />
      <GlobalInstructionsSection />
    </main>
  );
}

export default AiPage;
