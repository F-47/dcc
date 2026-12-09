import { Bot, RefreshCw } from "lucide-react";
import PageIntro from "@/components/page-intro";
import SectionError from "@/components/states/section-error";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import AiToolCard from "@/features/ai/ai-tool-card";
import SkillsSection from "@/features/ai/skills-section";
import { useGetAiTools, useGetSkills, useInstallAiTool } from "@/services/ai";
import { describeApiError } from "@/services/axios";

function AiPage() {
  const toolsQuery = useGetAiTools();
  const skillsQuery = useGetSkills();
  const installMutation = useInstallAiTool();

  const install = (id: Parameters<typeof installMutation.mutate>[0]) =>
    installMutation.mutate(id, {
      onSuccess: () =>
        toast.add({
          title: "Install started in a terminal window",
          description: "When it finishes, come back here and the card updates.",
          type: "success",
        }),
      onError: (error) =>
        toast.add({
          title: "Couldn't start the install",
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  return (
    <main className="space-y-8">
      <PageIntro
        icon={Bot}
        category="AI"
        title="AI tools and skills"
        description="The AI coding tools on this computer, and the skills they can use."
      />

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-semibold">Tools</h2>
          <Button variant="ghost" size="sm" onClick={() => toolsQuery.refetch()} disabled={toolsQuery.isFetching}>
            <RefreshCw className={toolsQuery.isFetching ? "size-4 animate-spin" : "size-4"} />
            Check again
          </Button>
        </div>
        {toolsQuery.isPending ? (
          <div className="grid gap-3 md:grid-cols-3">
            <Skeleton className="h-36 rounded-xl" />
            <Skeleton className="h-36 rounded-xl" />
            <Skeleton className="h-36 rounded-xl" />
          </div>
        ) : toolsQuery.isError ? (
          <SectionError
            error={toolsQuery.error}
            fallback="Couldn't check your AI tools"
            onRetry={() => toolsQuery.refetch()}
          />
        ) : (
          <div className="grid gap-3 md:grid-cols-3">
            {toolsQuery.data.map((tool) => (
              <AiToolCard
                key={tool.id}
                tool={tool}
                installing={installMutation.isPending && installMutation.variables === tool.id}
                onInstall={() => install(tool.id)}
              />
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="font-semibold">Global installed skills</h2>
          <p className="text-muted-foreground text-sm">
            Skills installed in your home folder, so every project can use them. Each one is listed once, with the tools
            that can use it.
          </p>
        </div>
        {skillsQuery.isPending ? (
          <Skeleton className="h-64 rounded-xl" />
        ) : skillsQuery.isError ? (
          <SectionError
            error={skillsQuery.error}
            fallback="Couldn't read your skills"
            onRetry={() => skillsQuery.refetch()}
          />
        ) : (
          <SkillsSection skills={skillsQuery.data} />
        )}
      </section>
    </main>
  );
}

export default AiPage;
