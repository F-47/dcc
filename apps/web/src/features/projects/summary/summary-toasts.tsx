import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useEffectEvent, useRef } from "react";
import { useLocation, useNavigate } from "react-router";
import type { TSummaryInProgress } from "@deveye/shared";
import { toast } from "@/components/ui/toast";
import { projectSummaryQuery, useGetSummariesInProgress } from "@/services/projects/project-summary";

function SummaryToasts() {
  const { data: inProgress } = useGetSummariesInProgress();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const previous = useRef<TSummaryInProgress[]>([]);
  const shown = useRef(new Set<number>());

  const announce = useEffectEvent(async ({ projectId, projectName }: TSummaryInProgress) => {
    const { error } = await queryClient.fetchQuery({ ...projectSummaryQuery(String(projectId)), staleTime: 0 });
    const url = `/projects/${projectId}/summary`;
    if (pathname === url) return;

    toast.add({
      title: error ? `Couldn't write the summary of ${projectName}` : `The summary of ${projectName} is ready`,
      description: error ?? undefined,
      type: error ? "error" : "success",
      timeout: 15_000,
      actionProps: { children: "Open", onClick: () => void navigate(url) },
    });
  });

  useEffect(() => {
    if (!inProgress) return;

    for (const { projectId, projectName } of inProgress) {
      const id = `summary-${projectId}`;

      if (pathname === `/projects/${projectId}/summary`) {
        shown.current.delete(projectId);
        toast.close(id);
      } else if (!shown.current.has(projectId)) {
        shown.current.add(projectId);
        toast.add({
          id,
          title: `Writing the summary of ${projectName}`,
          description: "You'll get a message here when it's done.",
          type: "loading",
        });
      }
    }

    const finished = previous.current.filter(
      ({ projectId }) => !inProgress.some((summary) => summary.projectId === projectId),
    );
    previous.current = inProgress;

    for (const summary of finished) {
      shown.current.delete(summary.projectId);
      toast.close(`summary-${summary.projectId}`);
      announce(summary).catch(() => {});
    }
  }, [inProgress, pathname]);

  return null;
}

export default SummaryToasts;
