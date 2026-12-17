import { Loader2, ScrollText, Sparkles } from "lucide-react";
import { useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { AI_TOOL_NAMES } from "@dcc/shared";
import CopyTextButton from "@/components/copy-text-button";
import PageIntro from "@/components/page-intro";
import EmptyState from "@/components/states/empty-state";
import QueryFallback from "@/components/states/query-fallback";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import { toArchitectureDiagram, toDataModelDiagram, toFlowDiagram } from "@/features/projects/summary/diagram-source";
import MermaidDiagram from "@/features/projects/summary/mermaid-diagram";
import { useAiChoice } from "@/hooks/use-ai-choice";
import { describeApiError } from "@/services/api/axios";
import { useGenerateProjectSummary, useGetProjectSummary } from "@/services/projects/project-summary";
import { formatDate } from "@/utils/date";

function SummaryPage() {
  const { projectId = "" } = useParams();
  const summaryQuery = useGetProjectSummary(projectId);
  const generateMutation = useGenerateProjectSummary(projectId);
  const { choice, isLoaded } = useAiChoice("summary");
  const confirmRef = useRef<HTMLButtonElement>(null);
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
  const isBusy = isGenerating || generateMutation.isPending;

  const handleGenerate = () => {
    if (!choice) return;

    setIsConfirming(false);
    generateMutation.mutate(choice, {
      onError: (mutationError) =>
        toast.add({
          title: "Couldn't start the summary",
          description: describeApiError(mutationError, "Something went wrong"),
          type: "error",
        }),
    });
  };

  const generateButton = (
    <Button
      className="shrink-0"
      variant={summary ? "outline" : "default"}
      disabled={isBusy || !choice}
      onClick={() => setIsConfirming(true)}
    >
      {isBusy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
      {isBusy ? "Writing..." : summary ? "Write again" : "Write summary"}
    </Button>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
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
              : "An AI tool reads the project and writes an overview, diagrams of the architecture, database and key flows, and notes on security."
          }
          action={generateButton}
        />
      )}

      {summary && (
        <Tabs defaultValue="overview" className="gap-4">
          <TabsList>
            <TabsTrigger value="overview" className="px-3">
              Overview
            </TabsTrigger>
            <TabsTrigger value="architecture" className="px-3">
              Architecture
            </TabsTrigger>
            <TabsTrigger value="data" className="px-3">
              Data model
            </TabsTrigger>
            <TabsTrigger value="flows" className="px-3">
              Key flows
            </TabsTrigger>
            <TabsTrigger value="security" className="px-3">
              Security
            </TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6 rounded-xl border p-5">
            <p className="max-w-[75ch] leading-relaxed whitespace-pre-wrap">{summary.overview}</p>

            {summary.stack.length > 0 && (
              <section className="space-y-2">
                <h2 className="text-base font-semibold">Stack</h2>
                <ul className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
                  {summary.stack.map(({ name, use }) => (
                    <li key={name}>
                      <span className="font-medium">{name}</span>
                      <span className="text-muted-foreground"> · {use}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {summary.run.length > 0 && (
              <section className="space-y-2">
                <h2 className="text-base font-semibold">How to run it</h2>
                <ol className="space-y-2">
                  {summary.run.map(({ command, description }, index) => (
                    <li key={index} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <CopyTextButton text={command} copiedTitle="Command copied" />
                      <span className="text-muted-foreground">{description}</span>
                    </li>
                  ))}
                </ol>
              </section>
            )}
          </TabsContent>

          <TabsContent value="architecture" className="space-y-4">
            <MermaidDiagram title="Architecture" source={toArchitectureDiagram(summary.architecture)} />
            <ul className="divide-border divide-y rounded-xl border">
              {summary.architecture.parts.map(({ name, path, role }) => (
                <li key={name} className="space-y-1 p-3">
                  <p className="flex flex-wrap items-center gap-2 font-medium">
                    {name}
                    {path && <code className="text-muted-foreground text-xs font-normal">{path}</code>}
                  </p>
                  <p className="text-muted-foreground">{role}</p>
                </li>
              ))}
            </ul>
          </TabsContent>

          <TabsContent value="data">
            {summary.dataModel.entities.length > 0 ? (
              <MermaidDiagram title="Data model" source={toDataModelDiagram(summary.dataModel)} />
            ) : (
              <p className="text-muted-foreground rounded-xl border p-4">
                No database tables were found in this project.
              </p>
            )}
          </TabsContent>

          <TabsContent value="flows" className="space-y-6">
            {summary.flows.length === 0 && (
              <p className="text-muted-foreground rounded-xl border p-4">No key flows were found in this project.</p>
            )}
            {summary.flows.map((flow) => (
              <section key={flow.name} className="space-y-2">
                <h2 className="text-base font-semibold">{flow.name}</h2>
                <p className="text-muted-foreground max-w-[75ch]">{flow.description}</p>
                <MermaidDiagram title={flow.name} source={toFlowDiagram(flow)} />
              </section>
            ))}
          </TabsContent>

          <TabsContent value="security" className="space-y-6 rounded-xl border p-5">
            <p className="text-muted-foreground">
              A description of what the AI tool found while reading the code, not a security review.
            </p>
            <section className="space-y-2">
              <h2 className="text-base font-semibold">Sign-in and access</h2>
              <p className="max-w-[75ch] leading-relaxed">{summary.security.access}</p>
            </section>
            {(
              [
                ["Protections", summary.security.mechanisms],
                ["Trust boundaries", summary.security.trustBoundaries],
                ["Known limitations", summary.security.limitations],
              ] as const
            ).map(([title, points]) => (
              <section key={title} className="space-y-2">
                <h2 className="text-base font-semibold">{title}</h2>
                {points.length === 0 && <p className="text-muted-foreground">None found.</p>}
                <ul className="space-y-2">
                  {points.map(({ name, description }) => (
                    <li key={name} className="max-w-[75ch]">
                      <span className="font-medium">{name}</span>
                      <p className="text-muted-foreground">{description}</p>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </TabsContent>
        </Tabs>
      )}

      <Dialog open={isConfirming} onOpenChange={setIsConfirming}>
        <DialogContent className="sm:max-w-md" initialFocus={confirmRef}>
          <DialogHeader>
            <DialogTitle>Write the summary?</DialogTitle>
            <DialogDescription>
              DCC will use{" "}
              <span className="text-primary font-medium">
                {choice && AI_TOOL_NAMES[choice.tool]}
                {choice?.model && ` (${choice.model})`}
              </span>
              . To use another tool or model, change it on the <Link to="/ai?defaults=open">AI page</Link>.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setIsConfirming(false)}>
              Cancel
            </Button>
            <Button ref={confirmRef} onClick={handleGenerate}>
              Write summary
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default SummaryPage;
