import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Activity, AlertCircle, Clock, Plus, RefreshCw, Server } from "lucide-react";
import { useState } from "react";
import { useParams } from "react-router";

import { restartDevServer, stopDevServer, useGetProjectDevServers } from "@/services/dev-servers";

import DevServerCard from "./components/dev-server-card";
import DevServerForm from "./components/dev-server-form";

function getErrorMessage(error: unknown) {
  if (error && typeof error === "object" && "response" in error) {
    const response = error.response;

    if (response && typeof response === "object" && "data" in response) {
      const data = response.data;

      if (data && typeof data === "object" && "message" in data && typeof data.message === "string") {
        return data.message;
      }
    }
  }

  return "Something went wrong. Please try again.";
}

export default function DevServers() {
  const { projectId } = useParams<{ projectId: string }>();
  const queryClient = useQueryClient();
  const [isStartDialogOpen, setIsStartDialogOpen] = useState(false);

  const serversQuery = useGetProjectDevServers(projectId ?? "");

  const servers = serversQuery.data?.data ?? [];

  const invalidateServers = async () => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["projects", projectId, "dev-servers"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["dev-servers"],
      }),
    ]);
  };

  const stopMutation = useMutation({
    mutationFn: (serverId: string) => stopDevServer(projectId!, serverId),
    onSuccess: invalidateServers,
  });

  const restartMutation = useMutation({
    mutationFn: (serverId: string) => restartDevServer(projectId!, serverId),
    onSuccess: invalidateServers,
  });

  const isPending = stopMutation.isPending || restartMutation.isPending;

  const runningCount = servers.filter((server) => server.status === "RUNNING").length;
  const stoppedCount = servers.filter((server) => server.status === "STOPPED" || server.status === "CRASHED").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Dev Servers</h1>
          <p className="text-muted-foreground text-sm">
            Start, stop, and monitor development servers for this project.
          </p>
        </div>

        <Dialog open={isStartDialogOpen} onOpenChange={setIsStartDialogOpen}>
          <Button onClick={() => setIsStartDialogOpen(true)}>
            <Plus className="mr-2 size-4" />
            Start Server
          </Button>

          <DialogContent>
            <DialogHeader>
              <DialogTitle>Start a development server</DialogTitle>
              <DialogDescription>Choose a workspace and script from your project's package.json.</DialogDescription>
            </DialogHeader>

            <DevServerForm projectId={projectId ?? ""} setIsOpen={setIsStartDialogOpen} />
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div className="space-y-1">
              <p className="text-muted-foreground text-sm">Total servers</p>
              <p className="text-2xl font-semibold">{servers.length}</p>
            </div>
            <Server className="text-muted-foreground size-5" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div className="space-y-1">
              <p className="text-muted-foreground text-sm">Running</p>
              <p className="text-2xl font-semibold">{runningCount}</p>
            </div>
            <Activity className="text-muted-foreground size-5" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="flex items-center justify-between p-4">
            <div className="space-y-1">
              <p className="text-muted-foreground text-sm">Stopped</p>
              <p className="text-2xl font-semibold">{stoppedCount}</p>
            </div>
            <Clock className="text-muted-foreground size-5" />
          </CardContent>
        </Card>
      </div>

      {serversQuery.isLoading ? (
        <div className="flex min-h-48 items-center justify-center">
          <RefreshCw className="text-muted-foreground size-5 animate-spin" />
        </div>
      ) : serversQuery.isError ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 p-8 text-center">
            <AlertCircle className="text-destructive size-8" />
            <div className="space-y-1">
              <h3 className="font-medium">Unable to load development servers</h3>
              <p className="text-muted-foreground text-sm">{getErrorMessage(serversQuery.error)}</p>
            </div>
            <Button variant="outline" onClick={() => serversQuery.refetch()}>
              <RefreshCw className="mr-2 size-4" />
              Try again
            </Button>
          </CardContent>
        </Card>
      ) : servers.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-4 p-10 text-center">
            <div className="bg-muted flex size-12 items-center justify-center rounded-xl">
              <Server className="text-muted-foreground size-6" />
            </div>

            <div className="max-w-sm space-y-1">
              <h3 className="font-semibold">No development servers</h3>
              <p className="text-muted-foreground text-sm">
                This project doesn't have any managed development servers yet. Start one to monitor it here.
              </p>
            </div>

            <Button onClick={() => setIsStartDialogOpen(true)}>
              <Plus className="mr-2 size-4" />
              Start your first server
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {servers.map((server) => (
            <DevServerCard
              key={server.id}
              server={server}
              onStop={(serverId) => stopMutation.mutate(serverId)}
              onRestart={(serverId) => restartMutation.mutate(serverId)}
              isPending={isPending}
            />
          ))}
        </div>
      )}
    </div>
  );
}
