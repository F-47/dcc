import { Bot } from "lucide-react";
import PageIntro from "@/components/page-intro";
import GlobalInstructionsSection from "@/features/ai/memory/global-instructions-section";
import AiToolsSection from "@/features/ai/tools/ai-tools-section";

function AiPage() {
  return (
    <main className="space-y-8">
      <PageIntro
        icon={Bot}
        category="AI"
        title="AI tools"
        description="The AI coding tools on this computer, and how much you use them."
      />

      <AiToolsSection />
      <GlobalInstructionsSection />
    </main>
  );
}

export default AiPage;
