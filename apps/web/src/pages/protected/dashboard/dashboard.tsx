import { useGetRecentProjects } from "@/services/projects";
import OverviewSection from "./components/overview-section";
import ProjectsSection from "./components/projects-section";
import QuickActionsSection from "./components/quick-actions-section";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import ProjectForm from "./components/project-form";
import { useState } from "react";
import type { TGetProject } from "@dcc/shared";

function Dashboard() {
  const { data: response, isPending, isError, error, refetch } = useGetRecentProjects();
  const [isOpen, setIsOpen] = useState(false);
  const [selectedProject, setSelectedProject] = useState<TGetProject | null>(null);
  const isDialogOpen = isOpen || Boolean(selectedProject);
  const handleDialogChange = (open: boolean) => {
    if (!open) {
      setIsOpen(false);
      setSelectedProject(null);
    }
  };

  const projects = response?.data ?? [];

  return (
    <div className="space-y-8">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-muted-foreground text-sm">Manage your development workspace from one place.</p>
      </div>
      <OverviewSection projectsLength={projects.length} />
      <ProjectsSection
        setIsOpen={setIsOpen}
        setSelectedProject={setSelectedProject}
        projects={projects}
        isLoading={isPending}
        isError={isError}
        error={error}
        refetch={refetch}
      />
      <QuickActionsSection setIsOpen={setIsOpen} />

      <Dialog open={isDialogOpen} onOpenChange={handleDialogChange}>
        <DialogContent className="sm:max-w-[425px]">
          <ProjectForm project={selectedProject ?? undefined} setIsOpen={setIsOpen} />
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default Dashboard;
