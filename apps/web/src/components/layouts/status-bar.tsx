import type { TStatusBarItem } from "@deveye/shared";
import ModFrame from "@/features/mods/mod-frame";
import { useCustomLayout } from "@/hooks/use-custom-layout";
import { useUiConfig } from "@/hooks/use-ui-config";
import StatusItem from "./status-item";
import WaitingTerminals from "./waiting-terminals";

const DEFAULT_LEFT: TStatusBarItem[] = ["agent", "git-account"];
const DEFAULT_RIGHT: TStatusBarItem[] = ["commands", "editor", "theme"];

function StatusBar() {
  const { config, mods } = useUiConfig();
  const hasCustomLayout = useCustomLayout() !== null;
  const { left = DEFAULT_LEFT, right = DEFAULT_RIGHT } = config.statusBar ?? {};

  if (hasCustomLayout) return null;

  return (
    <footer
      data-ui="status-bar"
      aria-label="Status bar"
      className="bg-sidebar text-foreground @container fixed inset-x-0 bottom-0 z-40 flex h-(--status-bar-height) items-center justify-between gap-2 border-t px-2 backdrop-blur-xl"
    >
      <div className="flex min-w-0 items-center gap-1">
        {[...new Set(left)].map((item) => (
          <StatusItem key={item} item={item} />
        ))}
        <WaitingTerminals />
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {mods
          .filter(({ place }) => place === "status-bar")
          .map((mod) => (
            <div
              key={mod.id}
              data-ui="mod"
              data-mod={mod.id}
              style={{ width: mod.width }}
              className="hidden h-(--status-bar-height) items-center @4xl:flex"
            >
              <ModFrame mod={mod} className="size-full min-w-0" />
            </div>
          ))}
        {[...new Set(right)].map((item) => (
          <StatusItem key={item} item={item} />
        ))}
      </div>
    </footer>
  );
}

export default StatusBar;
