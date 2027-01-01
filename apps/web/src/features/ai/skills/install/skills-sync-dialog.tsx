import { ArrowLeftRight, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { useGetSkillSyncPlan, useSyncSkills } from "@/services/ai/ai";
import { describeApiError } from "@/services/api/axios";
import { pluralize } from "@/utils/pluralize";
import { describeSyncResult, toolNames } from "./skill-sync-label";

type Props = {
  projectId?: string;
};

function SkillsSyncDialog({ projectId }: Props) {
  const [open, setOpen] = useState(false);
  const planQuery = useGetSkillSyncPlan(open, projectId);
  const syncMutation = useSyncSkills(projectId);
  const plan = planQuery.data;

  const sync = () =>
    syncMutation.mutate(undefined, {
      onSuccess: (result) => {
        setOpen(false);
        toast.add({ title: "Skills synced", description: describeSyncResult(result), type: "success" });
      },
      onError: (error) =>
        toast.add({
          title: "Couldn't sync skills",
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <ArrowLeftRight className="size-4" />
        Sync to all tools
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Sync skills to all tools</DialogTitle>
            <DialogDescription>
              Each skill gets a link in the folders of the tools that can't see it yet. Links, not copies: editing a
              skill in one place updates it everywhere.
            </DialogDescription>
          </DialogHeader>

          {planQuery.isPending ? (
            <Skeleton className="h-24" />
          ) : planQuery.isError ? (
            <p className="text-destructive text-sm">
              {describeApiError(planQuery.error, "Couldn't check your skills")}
            </p>
          ) : (
            <div className="max-h-80 space-y-3 overflow-auto text-sm">
              {plan?.links.length === 0 ? (
                <p className="text-muted-foreground">Every skill is already available to all tools.</p>
              ) : (
                <ul className="space-y-1">
                  {plan?.links.map((link) => (
                    <li key={link.path} className="flex justify-between gap-3">
                      <span className="font-medium">{link.skillName}</span>
                      <span className="text-muted-foreground">→ {toolNames(link.tools)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {plan && plan.conflicts.length > 0 && (
                <div className="space-y-1 rounded-md border border-amber-500/40 bg-amber-500/5 p-3">
                  <p className="flex items-center gap-1.5 font-medium">
                    <TriangleAlert className="size-4 text-amber-500" />
                    Skipped: another skill already uses these names
                  </p>
                  <ul className="text-muted-foreground space-y-0.5 font-mono text-xs break-all">
                    {plan.conflicts.map((link) => (
                      <li key={link.path}>{link.path}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={sync}
              disabled={!plan || syncMutation.isPending}
              disabledReason={plan?.links.length === 0 && "Every tool already has these skills"}
            >
              {syncMutation.isPending ? "Linking…" : `Create ${pluralize(plan?.links.length ?? 0, "link")}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default SkillsSyncDialog;
