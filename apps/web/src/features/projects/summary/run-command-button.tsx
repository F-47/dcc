import { Loader2, Play } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { startDevServerCommandSchema } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
import { useStartDevServer } from "@/services/dev-servers/dev-servers";

type Props = {
  projectId: string;
  command: string;
};

// Asks first, because an AI tool wrote the command after reading files DevEye can't vouch for.
function RunCommandButton({ projectId, command }: Props) {
  const navigate = useNavigate();
  const startMutation = useStartDevServer(projectId);
  const [isConfirming, setIsConfirming] = useState(false);
  const request = startDevServerCommandSchema.safeParse({ workspacePath: ".", command }).data;

  if (!request) return null;

  const handleRun = () =>
    startMutation.mutate(request, {
      onSuccess: (server) => navigate(`/projects/${projectId}/dev-servers/${server.id}/logs`),
      onError: (error) =>
        toast.add({
          title: "Couldn't run the command",
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  return (
    <>
      <Button variant="outline" size="sm" aria-label={`Run ${command}`} onClick={() => setIsConfirming(true)}>
        <Play className="size-3.5" />
        Run
      </Button>

      <Dialog open={isConfirming} onOpenChange={setIsConfirming}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Run this command?</DialogTitle>
            <DialogDescription>
              An AI tool wrote it, so check it first. It runs in the project's root folder, and you can follow or stop
              it in Dev Servers.
            </DialogDescription>
          </DialogHeader>
          <code className="bg-muted/50 rounded-md p-3 text-sm wrap-anywhere whitespace-pre-wrap">
            {request.command}
          </code>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setIsConfirming(false)}>
              Cancel
            </Button>
            <Button disabled={startMutation.isPending} onClick={handleRun}>
              {startMutation.isPending ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
              Run
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default RunCommandButton;
