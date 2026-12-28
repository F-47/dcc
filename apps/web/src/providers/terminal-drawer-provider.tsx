import { useEffect, useState, type ReactNode } from "react";
import { useLocation } from "react-router";
import {
  TERMINAL_SNAP_POINTS,
  TerminalDrawerContext,
  type TTerminalDrawer,
  type TTerminalSnapPoint,
} from "@/hooks/use-terminal-drawer";
import { useClearTerminalAlert, useGetTerminalAlerts } from "@/services/ai/ai-terminals";
import { setDocumentBadge } from "@/utils/document-title";

type TPanes = { leftId: string | null; rightId: string | null; isRightActive: boolean };

function withSelected(panes: TPanes, sessionId: string): TPanes {
  if (sessionId === panes.leftId) return { ...panes, isRightActive: false };
  if (sessionId === panes.rightId) return { ...panes, isRightActive: true };
  return panes.isRightActive ? { ...panes, rightId: sessionId } : { ...panes, leftId: sessionId };
}

const NO_ALERTS: TTerminalDrawer["alerts"] = new Map();

export function TerminalDrawerProvider({ children }: { children: ReactNode }) {
  const [snapPoint, setSnapPoint] = useState<TTerminalSnapPoint>(TERMINAL_SNAP_POINTS.lowered);
  const [panes, setPanes] = useState<TPanes>({ leftId: null, rightId: null, isRightActive: false });
  const alerts = useGetTerminalAlerts().data ?? NO_ALERTS;
  const clearAlert = useClearTerminalAlert();
  const { pathname } = useLocation();
  const [lastPathname, setLastPathname] = useState(pathname);

  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    if (snapPoint === TERMINAL_SNAP_POINTS.full) setSnapPoint(TERMINAL_SNAP_POINTS.half);
  }

  const isOpen = snapPoint !== TERMINAL_SNAP_POINTS.lowered;

  useEffect(() => {
    setDocumentBadge(alerts.size);
    return () => setDocumentBadge(0);
  }, [alerts.size]);

  const select = (sessionId: string) => setPanes((current) => withSelected(current, sessionId));

  const value: TTerminalDrawer = {
    snapPoint,
    isOpen,
    selectedId: panes.isRightActive ? panes.rightId : panes.leftId,
    leftId: panes.leftId,
    rightId: panes.rightId,
    alerts,
    clearAlert,
    setSnapPoint,
    toggle: () => setSnapPoint(isOpen ? TERMINAL_SNAP_POINTS.lowered : TERMINAL_SNAP_POINTS.full),
    close: () => setSnapPoint(TERMINAL_SNAP_POINTS.lowered),
    show: (sessionId) => {
      select(sessionId);
      setSnapPoint(TERMINAL_SNAP_POINTS.full);
    },
    select,
    split: (leftId, rightId) => setPanes({ leftId, rightId, isRightActive: true }),
    unsplit: (keptId) => setPanes({ leftId: keptId, rightId: null, isRightActive: false }),
  };

  return <TerminalDrawerContext.Provider value={value}>{children}</TerminalDrawerContext.Provider>;
}
