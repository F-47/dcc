import type { CSSProperties } from "react";
import type { TFloatingCorner } from "@deveye/shared";
import { TERMINAL_SNAP_POINTS } from "@/hooks/use-terminal-drawer";
import { useUiConfig } from "@/hooks/use-ui-config";
import { useGetTerminals } from "@/services/ai/ai-terminals";
import ModFrame from "./mod-frame";

const CORNERS: Record<TFloatingCorner, string> = {
  "top-left": "top-[calc(var(--header-height)+1rem)] left-[calc(var(--navigation-width)+1rem)]",
  "top-right": "top-[calc(var(--header-height)+1rem)] right-[calc(var(--aside-width)+1rem)]",
  "bottom-left":
    "bottom-[calc(var(--status-bar-height)+var(--lowered-terminal)+1rem)] left-[calc(var(--navigation-width)+1rem)]",
  "bottom-right":
    "right-[calc(var(--aside-width)+1rem)] bottom-[calc(var(--status-bar-height)+var(--lowered-terminal)+1rem)]",
};

function FloatingMods() {
  const { config, mods } = useUiConfig();
  const hasTerminals = (useGetTerminals().data?.length ?? 0) > 0;
  const loweredTerminal = hasTerminals ? TERMINAL_SNAP_POINTS.lowered : "0px";

  return (config.floating ?? []).map(({ mod: id, corner, width, height }) => {
    const mod = mods.find((other) => other.id === id);

    return (
      mod && (
        <section
          key={id}
          data-ui="mod"
          data-mod={id}
          aria-label={mod.title}
          style={{ width, height, "--lowered-terminal": loweredTerminal } as CSSProperties}
          className={`bg-popover fixed z-30 hidden flex-col overflow-hidden rounded-xl border shadow-lg lg:flex ${CORNERS[corner]}`}
        >
          <ModFrame mod={mod} className="min-h-0 w-full flex-1" />
        </section>
      )
    );
  });
}

export default FloatingMods;
