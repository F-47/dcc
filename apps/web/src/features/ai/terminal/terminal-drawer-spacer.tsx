import { TERMINAL_SNAP_POINTS, useTerminalDrawer, type TTerminalSnapPoint } from "@/hooks/use-terminal-drawer";
import { useGetTerminals } from "@/services/ai/ai-terminals";

const SPACER_HEIGHTS = new Map<TTerminalSnapPoint, string>([
  [TERMINAL_SNAP_POINTS.lowered, TERMINAL_SNAP_POINTS.lowered],
  [TERMINAL_SNAP_POINTS.half, "45dvh"],
  [TERMINAL_SNAP_POINTS.full, "45dvh"],
]);

function TerminalDrawerSpacer() {
  const { snapPoint } = useTerminalDrawer();
  const hasSessions = (useGetTerminals().data?.length ?? 0) > 0;

  if (!hasSessions) return null;

  return <div aria-hidden className="shrink-0" style={{ height: SPACER_HEIGHTS.get(snapPoint) }} />;
}

export default TerminalDrawerSpacer;
