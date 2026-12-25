import { Bot } from "lucide-react";
import { useState } from "react";
import PageIntro from "@/components/page-intro";
import GlobalInstructionsSection from "@/features/ai/memory/global-instructions-section";
import AiToolsActions from "@/features/ai/tools/ai-tools-actions";
import AiToolsSection from "@/features/ai/tools/ai-tools-section";

function AiPage() {
  const [usageDays, setUsageDays] = useState(30);

  return (
    <main className="space-y-4 [&>section~section]:pt-4">
      <div className="flex flex-col items-start justify-between gap-4 xl:flex-row xl:items-end">
        <PageIntro
          icon={Bot}
          category="AI"
          title="AI tools"
          description="The AI coding tools on this computer. Usage comes from each tool's history, and cost shows only where the tool records it."
        />
        <AiToolsActions days={usageDays} onDaysChange={setUsageDays} />
      </div>

      <AiToolsSection days={usageDays} />
      <GlobalInstructionsSection />
    </main>
  );
}

export default AiPage;
