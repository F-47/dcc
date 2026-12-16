import { useParams } from "react-router";
import SectionError from "@/components/states/section-error";
import { Skeleton } from "@/components/ui/skeleton";
import { PERMISSION_TOOLS } from "@/features/ai/permissions/permission-tools";
import ToolPermissions from "@/features/ai/permissions/tool-permissions";
import { useGetAiPermissions } from "@/services/ai/ai-permissions";

function ProjectPermissionsPage() {
  const { projectId = "" } = useParams();
  const permissionsQuery = useGetAiPermissions(projectId);

  return (
    <main className="space-y-4">
      <div>
        <h2 className="font-semibold">Permissions</h2>
        <p className="text-muted-foreground text-sm">
          What your AI tools may do in this project without asking, merged from every settings file. Hover a badge to
          see its file.
        </p>
      </div>

      {permissionsQuery.isPending ? (
        <Skeleton className="h-48 rounded-xl" />
      ) : permissionsQuery.isError ? (
        <SectionError
          error={permissionsQuery.error}
          fallback="Couldn't read this project's AI permissions"
          onRetry={() => permissionsQuery.refetch()}
        />
      ) : (
        <>
          {permissionsQuery.data.unreadableFiles.map((path) => (
            <p key={path} className="text-destructive text-sm">
              Couldn't read <span className="font-mono text-xs">{path}</span>: check it for typos.
            </p>
          ))}
          {PERMISSION_TOOLS.map((config) => (
            <ToolPermissions key={config.tool} config={config} permissions={permissionsQuery.data} />
          ))}
        </>
      )}
    </main>
  );
}

export default ProjectPermissionsPage;
