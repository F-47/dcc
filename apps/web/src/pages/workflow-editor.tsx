import { Workflow } from "lucide-react";
import { useParams } from "react-router";
import PageIntro from "@/components/page-intro";
import SectionError from "@/components/states/section-error";
import { Skeleton } from "@/components/ui/skeleton";
import WorkflowForm from "@/features/workflows/workflow-form";
import { useGetWorkflow } from "@/services/workflows";

function WorkflowEditorPage() {
  const { workflowId = "" } = useParams<{ workflowId: string }>();
  const workflowQuery = useGetWorkflow(workflowId);
  const isNew = workflowId === "";

  return (
    <main className="max-w-5xl space-y-4">
      <PageIntro
        icon={Workflow}
        category="Automation"
        title={isNew ? "New workflow" : "Edit workflow"}
        description="Pick what to run and in which order. One click on Run starts them all."
      />

      {isNew ? (
        <WorkflowForm />
      ) : workflowQuery.isPending ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : workflowQuery.isError ? (
        <SectionError
          fallback="Couldn't load the workflow"
          error={workflowQuery.error}
          onRetry={() => workflowQuery.refetch()}
        />
      ) : (
        <WorkflowForm key={workflowQuery.data.id} workflow={workflowQuery.data} />
      )}
    </main>
  );
}

export default WorkflowEditorPage;
