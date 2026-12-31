import { useParams } from "react-router";
import ModView from "@/features/mods/mod-view";
import { useUiConfig } from "@/hooks/use-ui-config";

function ModPage() {
  const { modId } = useParams();
  const { mods, folder } = useUiConfig();
  const mod = mods.find(({ id }) => id === modId);

  if (!mod)
    return folder ? <p className="text-muted-foreground">This mod is gone, or its files have a mistake.</p> : null;

  return <ModView key={mod.id} mod={mod} />;
}

export default ModPage;
