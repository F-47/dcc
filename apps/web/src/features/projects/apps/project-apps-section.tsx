import { Boxes, Eye, EyeOff, Pencil } from "lucide-react";
import { useState } from "react";
import type { TGetProject, TUpdateProjectAppPayload } from "@deveye/shared";
import StackBadges from "@/components/stack-badges";
import EmptyState from "@/components/states/empty-state";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
import { useUpdateProjectApp } from "@/services/projects/projects";
import { pluralize } from "@/utils/pluralize";
import AddAppButton from "./add-app-button";
import RenameAppDialog from "./rename-app-dialog";

type Props = {
  project: TGetProject;
};

function ProjectAppsSection({ project }: Props) {
  const projectId = String(project.id);
  const { packages, appChoices } = project;
  const hiddenApps = appChoices.filter(({ isHidden }) => isHidden);
  const isMonorepo = Boolean(project.metadata?.isMonorepo);

  const updateMutation = useUpdateProjectApp(projectId);
  const [renamedPath, setRenamedPath] = useState<string | null>(null);

  const update = (payload: TUpdateProjectAppPayload) =>
    updateMutation.mutate(payload, {
      onSuccess: () => setRenamedPath(null),
      onError: (error) =>
        toast.add({
          title: "Couldn't change the app",
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  return (
    <section className="space-y-4">
      <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-foreground text-lg font-semibold">
            {isMonorepo ? "Workspace packages" : "Apps in this folder"}
          </h2>
          <p className="text-muted-foreground text-sm">
            {isMonorepo
              ? `${pluralize(packages.length, "package")} in this monorepo.`
              : `${pluralize(packages.length, "app")}. Scripts in a package.json also show on Dev Servers and Tests.`}
          </p>
        </div>
        <AddAppButton projectId={projectId} />
      </div>

      {packages.length > 0 && (
        <ul className="border-border divide-border divide-y rounded-xl border">
          {packages.map((app) => (
            <li key={app.path} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-foreground min-w-0 truncate font-medium">
                <code className="bg-muted/50 mr-2 rounded px-1.5 py-0.5 text-xs">{app.path}</code>
                {app.name !== app.path.split("/").at(-1) && app.name}
              </p>

              <div className="flex items-center gap-2">
                <StackBadges stack={app} />
                <div className="text-muted-foreground flex shrink-0">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Rename ${app.path}`}
                    title="Rename"
                    disabled={updateMutation.isPending}
                    onClick={() => setRenamedPath(app.path)}
                  >
                    <Pencil />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Hide ${app.path}`}
                    title="Hide"
                    disabled={updateMutation.isPending}
                    onClick={() => update({ path: app.path, isHidden: true })}
                  >
                    <EyeOff />
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {packages.length === 0 && hiddenApps.length === 0 && (
        <EmptyState
          icon={Boxes}
          title="No packages found"
          description="This repository looks like a monorepo, but no nested package.json files were found within the scan limits."
        />
      )}

      {hiddenApps.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground text-sm">Hidden:</span>
          {hiddenApps.map(({ path }) => (
            <Button
              key={path}
              variant="outline"
              size="xs"
              className="font-mono"
              aria-label={`Show ${path}`}
              title="Show again"
              disabled={updateMutation.isPending}
              onClick={() => update({ path, isHidden: false })}
            >
              <Eye />
              {path}
            </Button>
          ))}
        </div>
      )}

      {renamedPath !== null && (
        <RenameAppDialog
          path={renamedPath}
          label={appChoices.find(({ path }) => path === renamedPath)?.label ?? ""}
          isBusy={updateMutation.isPending}
          onSave={update}
          onClose={() => setRenamedPath(null)}
        />
      )}
    </section>
  );
}

export default ProjectAppsSection;
