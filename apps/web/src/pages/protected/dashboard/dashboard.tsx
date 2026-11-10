import { Button } from "@/components/ui/button";
import { useGetHealth } from "@/services/health";
import { useGetProjects } from "@/services/projects";
import { Plus, RefreshCcw } from "lucide-react";
import { useState } from "react";
import { cn } from "cn";
import OverviewSection from "./components/overview-section";
import ProjectsSection from "./components/projects-section";
import QuickActionsSection from "./components/quick-actions-section";
import ThemeToggler from "@/components/theme-toggler";
import Logout from "@/components/logout";

function Dashboard() {
  const [isOpen, setIsOpen] = useState(false);

  const { data: response, isPending, isError, error, refetch } = useGetProjects();
  const {
    data: health,
    isPending: isCheckingAgent,
    isError: isAgentDisconnected,
    refetch: refetchHealth,
    isFetching: isRefreshingHealth,
  } = useGetHealth();

  const projects = response?.data ?? [];
  const agentStatus = health?.data;
  const agentConnected = !isCheckingAgent && !isAgentDisconnected && agentStatus?.status === "ok";
  const agentLabel = isCheckingAgent ? "Checking..." : agentConnected ? "Connected" : "Disconnected";

  return (
    <div className="space-y-8 p-10">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground text-sm">Manage your development workspace from one place.</p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            className="h-auto gap-2 px-3 py-1.5"
            onClick={() => refetchHealth()}
            disabled={isRefreshingHealth}
          >
            <span
              className={cn(
                "size-2 rounded-full",
                isCheckingAgent && "animate-pulse bg-yellow-500",
                agentConnected && "bg-green-500",
                !isCheckingAgent && !agentConnected && "bg-muted-foreground",
              )}
            />
            Agent {agentLabel}
            <RefreshCcw className={cn("size-4", isRefreshingHealth && "animate-spin")} />
          </Button>
          <Button className="flex items-center gap-2" onClick={() => setIsOpen(true)}>
            <Plus className="size-4" />
            New project
          </Button>
          <ThemeToggler />
          <Logout />
        </div>
      </div>
      <OverviewSection projectsLength={projects.length} />
      <ProjectsSection
        isOpen={isOpen}
        setIsOpen={setIsOpen}
        projects={projects}
        isLoading={isPending}
        isError={isError}
        error={error}
        refetch={refetch}
      />
      <QuickActionsSection setIsOpen={setIsOpen} />
    </div>
  );
}

export default Dashboard;
