import type { TUiMod } from "@deveye/shared";
import ModFrame from "./mod-frame";

type Props = {
  mod: TUiMod;
};

function ModView({ mod }: Props) {
  return (
    <div
      data-ui="mod"
      data-mod={mod.id}
      className="-m-4 flex h-[calc(100dvh-var(--header-height)-var(--status-bar-height))] flex-col sm:-m-8"
    >
      <ModFrame mod={mod} className="min-h-0 w-full flex-1" />
    </div>
  );
}

export default ModView;
