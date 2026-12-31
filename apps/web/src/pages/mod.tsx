import { useParams } from "react-router";
import ModFrame from "@/features/mods/mod-frame";
import { useUiConfig } from "@/hooks/use-ui-config";

function ModPage() {
  const { modId } = useParams();
  const { mods, folder } = useUiConfig();
  const mod = mods.find(({ id }) => id === modId);

  if (!mod)
    return folder ? <p className="text-muted-foreground">This mod is gone, or its files have a mistake.</p> : null;

  return (
    <div
      data-ui="mod"
      data-mod={mod.id}
      className="-m-4 flex h-[calc(100dvh-3.5rem-var(--status-bar-height))] flex-col sm:-m-8"
    >
      <ModFrame key={mod.id} mod={mod} className="min-h-0 w-full flex-1" />
    </div>
  );
}

export default ModPage;
