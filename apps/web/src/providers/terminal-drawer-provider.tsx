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

const NO_ALERTS: TTerminalDrawer["alerts"] = new Map();

export function TerminalDrawerProvider({ children }: { children: ReactNode }) {
  const [snapPoint, setSnapPoint] = useState<TTerminalSnapPoint>(TERMINAL_SNAP_POINTS.lowered);
  const [selectedId, setSelectedId] = useState<string | null>(null);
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

  const value: TTerminalDrawer = {
    snapPoint,
    isOpen,
    selectedId,
    alerts,
    clearAlert,
    setSnapPoint,
    toggle: () => setSnapPoint(isOpen ? TERMINAL_SNAP_POINTS.lowered : TERMINAL_SNAP_POINTS.full),
    close: () => setSnapPoint(TERMINAL_SNAP_POINTS.lowered),
    show: (sessionId) => {
      setSelectedId(sessionId);
      setSnapPoint(TERMINAL_SNAP_POINTS.full);
    },
  };

  return <TerminalDrawerContext.Provider value={value}>{children}</TerminalDrawerContext.Provider>;
}
