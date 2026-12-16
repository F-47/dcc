import { Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useGetProjects } from "@/services/projects/projects";
import DevServerForm from "./dev-server-form";

type Props = {
  projectId?: string;
  label?: string;
};

function StartDevServerDialog({ projectId, label = "Start server" }: Props) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <Button onClick={() => setIsOpen(true)}>
        <Plus className="size-4" />
        {label}
      </Button>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Start a development server</DialogTitle>
          <DialogDescription>
            {projectId ? "Choose" : "Pick a project, then choose"} a workspace and script from its package.json.
          </DialogDescription>
        </DialogHeader>

        {isOpen &&
          (projectId ? (
            <DevServerForm projectId={projectId} setIsOpen={setIsOpen} />
          ) : (
            <ProjectPicker setIsOpen={setIsOpen} />
          ))}
      </DialogContent>
    </Dialog>
  );
}

function ProjectPicker({ setIsOpen }: { setIsOpen: (isOpen: boolean) => void }) {
  const [projectId, setProjectId] = useState("");
  const projectsQuery = useGetProjects({ limit: 100, offset: 0 });

  const projects = projectsQuery.data?.items ?? [];
  const items = projects.map((project) => ({ value: String(project.id), label: project.name }));

  return (
    <div className="space-y-4">
      <Field>
        <FieldLabel>Project</FieldLabel>
        <Select items={items} value={projectId} onValueChange={(value) => setProjectId(value ?? "")}>
          <SelectTrigger className="w-full" disabled={projectsQuery.isPending || projects.length === 0}>
            <SelectValue placeholder={projectsQuery.isPending ? "Loading projects..." : "Select a project"} />
          </SelectTrigger>
          <SelectContent>
            {items.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {!projectsQuery.isPending && projects.length === 0 && (
          <p className="text-muted-foreground text-xs">Add a project first to start its servers.</p>
        )}
      </Field>

      {projectId ? (
        <DevServerForm key={projectId} projectId={projectId} setIsOpen={setIsOpen} />
      ) : (
        <div className="flex justify-end">
          <Button type="button" variant="ghost" onClick={() => setIsOpen(false)}>
            Cancel
          </Button>
        </div>
      )}
    </div>
  );
}

export default StartDevServerDialog;
