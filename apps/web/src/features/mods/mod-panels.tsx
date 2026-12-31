import type { TModPlace } from "@deveye/shared";
import { useUiConfig } from "@/hooks/use-ui-config";
import ModFrame from "./mod-frame";

type Props = {
  place: TModPlace;
};

function ModPanels({ place }: Props) {
  const mods = useUiConfig().mods.filter((mod) => mod.place === place);

  return mods.map((mod) => (
    <section key={mod.id} data-ui="mod" data-mod={mod.id} aria-label={mod.title} className="space-y-3">
      <h2 className="text-lg font-semibold">{mod.title}</h2>
      <div className="bg-card overflow-hidden rounded-xl border">
        <div style={{ height: mod.height }} className="flex flex-col">
          <ModFrame mod={mod} className="min-h-0 w-full flex-1" />
        </div>
      </div>
    </section>
  ));
}

export default ModPanels;
