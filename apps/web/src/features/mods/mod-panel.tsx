import type { TUiMod } from "@deveye/shared";
import ModFrame from "./mod-frame";

type Props = {
  mod: TUiMod;
};

function ModPanel({ mod }: Props) {
  return (
    <section data-ui="mod" data-mod={mod.id} aria-label={mod.title} className="space-y-3">
      <h2 className="text-lg font-semibold">{mod.title}</h2>
      <div className="bg-card overflow-hidden rounded-xl border">
        <div style={{ height: mod.height }} className="flex flex-col">
          <ModFrame mod={mod} className="min-h-0 w-full flex-1" />
        </div>
      </div>
    </section>
  );
}

export default ModPanel;
