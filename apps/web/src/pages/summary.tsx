import { BookOpen, Database, Loader2, Network, Route, ScrollText, ShieldCheck, Sparkles } from "lucide-react";
import { Suspense, useState } from "react";
import { useParams, useSearchParams } from "react-router";
import { AI_TOOL_NAMES, type TWriteSummary } from "@deveye/shared";
import PageIntro from "@/components/page-intro";
import EmptyState from "@/components/states/empty-state";
import PageLoading from "@/components/states/page-loading";
import QueryFallback from "@/components/states/query-fallback";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import ArchitectureTab from "@/features/projects/summary/architecture-tab";
import { toDataModelDiagram } from "@/features/projects/summary/diagram-source";
import FlowsTab from "@/features/projects/summary/flows-tab";
import MermaidDiagram from "@/features/projects/summary/mermaid-diagram";
import OverviewTab from "@/features/projects/summary/overview-tab";
import SecurityTab from "@/features/projects/summary/security-tab";
import SummaryUsage from "@/features/projects/summary/summary-usage";
import WriteSummaryDialog from "@/features/projects/summary/write-summary-dialog";
import { useAiChoice } from "@/hooks/use-ai-choice";
import { describeApiError } from "@/services/api/axios";
import { useGenerateProjectSummary, useGetProjectSummary } from "@/services/projects/project-summary";
import { formatDate } from "@/utils/date";
import { pluralize } from "@/utils/pluralize";

const SUMMARY_TABS = [
  { value: "overview", label: "Overview", icon: BookOpen, section: "overview" },
  { value: "architecture", label: "Architecture", icon: Network, section: "architecture" },
  { value: "data", label: "Data model", icon: Database, section: "dataModel" },
  { value: "flows", label: "Key flows", icon: Route, section: "flows" },
  { value: "security", label: "Security", icon: ShieldCheck, section: "security" },
] as const;

type TSummaryTab = (typeof SUMMARY_TABS)[number]["value"];

function SummaryPage() {
  const { projectId = "" } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const summaryQuery = useGetProjectSummary(projectId);
  const generateMutation = useGenerateProjectSummary(projectId);
  const { choice, isLoaded } = useAiChoice("summary");
  const [isConfirming, setIsConfirming] = useState(false);
  const hasNoTool = isLoaded && !choice;

  if (!summaryQuery.data) {
    return (
      <QueryFallback
        query={summaryQuery}
        loadingLabel="Loading summary..."
        errorTitle="Couldn't load the summary"
        backTo={{ to: `/projects/${projectId}`, label: "Back to project" }}
      />
    );
  }

  const { summary, generatedAt, isGenerating, error } = summaryQuery.data;
  const tabs = SUMMARY_TABS.filter(({ section }) => summary?.[section]);
  const tab = tabs.find(({ value }) => value === searchParams.get("tab"))?.value ?? "overview";
  const isBusy = isGenerating || generateMutation.isPending;

  const handleGenerate = (request: TWriteSummary) =>
    generateMutation.mutate(request, {
      onSuccess: () => setIsConfirming(false),
      onError: (mutationError) =>
        toast.add({
          title: "Couldn't start the summary",
          description: describeApiError(mutationError, "Something went wrong"),
          type: "error",
        }),
    });

  const drawing = <PageLoading label="Drawing the diagram..." />;

  const generateButton = (
    <Button
      className="shrink-0"
      variant={summary ? "outline" : "default"}
      disabled={isBusy}
      disabledReason={!choice && "No AI tool is installed"}
      onClick={() => setIsConfirming(true)}
    >
      {isBusy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
      {isBusy ? "Writing..." : summary ? "Write again" : "Write summary"}
    </Button>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
        <PageIntro
          icon={ScrollText}
          category="Project"
          title="Summary"
          description={
            summary && generatedAt
              ? `Written by ${AI_TOOL_NAMES[summary.writtenBy.tool]}${summary.writtenBy.model ? ` (${summary.writtenBy.model})` : ""} on ${formatDate(generatedAt)}. It can contain mistakes.`
              : "What this project does, how it's built and how to run it."
          }
        />
        {summary && generateButton}
      </div>

      {summary?.usage && <SummaryUsage usage={summary.usage} />}

      <div role="status" className="text-sm empty:hidden">
        {isGenerating && (
          <div className="flex items-center gap-4 rounded-xl border p-4">
            <Loader2 className="text-primary size-6 shrink-0 animate-spin" />
            <div>
              <p className="font-medium">Reading the project and writing the summary</p>
              <p className="text-muted-foreground">
                It can take from one to several minutes. You can leave this page: you'll get a message when it's done.
              </p>
            </div>
          </div>
        )}
        {error && <p className="text-destructive">{error}</p>}
      </div>

      {!summary && !isGenerating && (
        <EmptyState
          icon={ScrollText}
          title="No summary yet"
          description={
            hasNoTool
              ? "No AI tool is installed. Add one on the AI page."
              : "An AI tool reads the project and writes an overview, where to start, what you need to run it, diagrams and notes on security. You pick the sections."
          }
          action={generateButton}
        />
      )}

      {summary && (
        <Tabs
          value={tab}
          onValueChange={(value: TSummaryTab) => setSearchParams({ tab: value }, { replace: true })}
          className="gap-6"
        >
          <TabsList
            variant="line"
            className="h-10! w-full justify-start overflow-x-auto overflow-y-hidden border-b px-0"
          >
            {tabs.map(({ value, label, icon: Icon }) => (
              <TabsTrigger key={value} value={value} className="after:bg-primary flex-none px-3 after:bottom-[-3px]!">
                <Icon />
                {label}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="overview">
            <OverviewTab projectId={projectId} summary={summary} />
          </TabsContent>
          <TabsContent value="architecture">
            <Suspense fallback={drawing}>
              {summary.architecture && <ArchitectureTab architecture={summary.architecture} />}
            </Suspense>
          </TabsContent>
          <TabsContent value="data">
            {summary.dataModel?.entities.length ? (
              <Suspense fallback={drawing}>
                <MermaidDiagram title="Data model" source={toDataModelDiagram(summary.dataModel)}>
                  <p className="text-muted-foreground text-xs">
                    {pluralize(summary.dataModel.entities.length, "table")}. PK is a primary key, FK a foreign key and
                    UK a unique key.
                  </p>
                </MermaidDiagram>
              </Suspense>
            ) : (
              <p className="text-muted-foreground rounded-xl border p-4">
                No database tables were found in this project.
              </p>
            )}
          </TabsContent>
          <TabsContent value="flows">
            <Suspense fallback={drawing}>{summary.flows && <FlowsTab flows={summary.flows} />}</Suspense>
          </TabsContent>
          <TabsContent value="security">
            {summary.security && <SecurityTab projectId={projectId} security={summary.security} />}
          </TabsContent>
        </Tabs>
      )}

      {isConfirming && choice && (
        <WriteSummaryDialog
          choice={choice}
          hasSummary={Boolean(summary)}
          isPending={generateMutation.isPending}
          onWrite={handleGenerate}
          onClose={() => setIsConfirming(false)}
        />
      )}
    </div>
  );
}

export default SummaryPage;
