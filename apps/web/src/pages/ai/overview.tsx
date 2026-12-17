import { Bot } from "lucide-react";
import PageIntro from "@/components/page-intro";
import GlobalInstructionsSection from "@/features/ai/memory/global-instructions-section";
import AiDefaultsDialog from "@/features/ai/tools/ai-defaults-dialog";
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
        <AiDefaultsDialog />
      </div>

      <AiToolsSection />
      <GlobalInstructionsSection />
    </main>
  );
}

export default AiPage;
