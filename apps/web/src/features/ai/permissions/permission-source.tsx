import type { TPermissionRule, TPermissionScope } from "@deveye/shared";
import { Badge } from "@/components/ui/badge";

type Props = {
  source: Pick<TPermissionRule, "scope" | "configPath" | "waitsForTrust">;
};

const SCOPE_LABELS: Record<TPermissionScope, string> = {
  managed: "Managed",
  user: "Your settings",
  project: "Project, shared",
  local: "Project, only you",
  system: "System defaults",
};

function PermissionSource({ source }: Props) {
  return (
    <>
      <Badge variant={source.scope === "managed" ? "default" : "secondary"} title={source.configPath}>
        {SCOPE_LABELS[source.scope]}
      </Badge>
      {source.waitsForTrust && (
        <Badge variant="outline" title="Applies once you trust this folder in the tool">
          Waits for folder trust
        </Badge>
      )}
    </>
  );
}

export default PermissionSource;
