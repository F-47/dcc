import { useUiConfig } from "@/hooks/use-ui-config";
import ModFrame from "./mod-frame";

function ModWidgets() {
  const mods = useUiConfig().mods.filter(({ place }) => place === "sidebar");

  return mods.map((mod) => (
    <section
      key={mod.id}
      data-ui="mod"
      data-mod={mod.id}
      aria-label={mod.title}
      style={{ height: mod.height }}
      className="border-border flex max-h-[40dvh] shrink-0 flex-col border-t"
    >
      <ModFrame mod={mod} className="min-h-0 w-full flex-1" />
    </section>
  ));
}

export default ModWidgets;
