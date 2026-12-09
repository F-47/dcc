import { Plus, Workflow } from "lucide-react";
import { Link } from "react-router";
import PageIntro from "@/components/page-intro";
import EmptyState from "@/components/states/empty-state";
import SectionError from "@/components/states/section-error";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import WorkflowCard from "@/features/workflows/workflow-card";
import { describeApiError } from "@/services/axios";
import { useGetWorkflows, useWorkflowAction } from "@/services/workflows";

function WorkflowsPage() {
  const workflowsQuery = useGetWorkflows();
  const actionMutation = useWorkflowAction();

  const newButton = (
    <Button nativeButton={false} render={<Link to="/workflows/new" />}>
      <Plus className="size-4" />
      New workflow
    </Button>
  );

  return (
    <main className="space-y-4">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <PageIntro
          icon={Workflow}
          category="Automation"
          title="Workflows"
          description="Start several scripts and commands, across projects, with one click."
        />
        {newButton}
      </div>

      {workflowsQuery.isPending ? (
        <div className="space-y-4">
          <Skeleton className="h-40 rounded-xl" />
          <Skeleton className="h-40 rounded-xl" />
        </div>
      ) : workflowsQuery.isError ? (
        <SectionError
          error={workflowsQuery.error}
          fallback="Couldn't load your workflows"
          onRetry={() => workflowsQuery.refetch()}
        />
      ) : workflowsQuery.data.length === 0 ? (
        <EmptyState
          icon={Workflow}
          title="No workflows yet"
          description="Create one to start your agent, web app and anything else you need in one go."
          action={newButton}
        />
      ) : (
        <div className="space-y-4">
          {workflowsQuery.data.map((workflow) => (
            <WorkflowCard
              key={workflow.id}
              workflow={workflow}
              pendingAction={
                actionMutation.isPending && actionMutation.variables.id === workflow.id
                  ? actionMutation.variables.action
                  : undefined
              }
              onAction={(action) =>
                actionMutation.mutate(
                  { id: workflow.id, action },
                  {
                    onError: (error) =>
                      toast.add({
                        title: "Couldn't do that",
                        description: describeApiError(error, "Something went wrong"),
                        type: "error",
                      }),
                  },
                )
              }
            />
          ))}
        </div>
      )}
    </main>
  );
}

export default WorkflowsPage;
