import { useState, type ReactNode } from "react";
import { useLocation } from "react-router";
import {
  TERMINAL_SNAP_POINTS,
  TerminalDrawerContext,
  type TTerminalDrawer,
  type TTerminalSnapPoint,
} from "@/hooks/use-terminal-drawer";

export function TerminalDrawerProvider({ children }: { children: ReactNode }) {
  const [snapPoint, setSnapPoint] = useState<TTerminalSnapPoint>(TERMINAL_SNAP_POINTS.lowered);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const { pathname } = useLocation();
  const [lastPathname, setLastPathname] = useState(pathname);

  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    if (snapPoint === TERMINAL_SNAP_POINTS.full) setSnapPoint(TERMINAL_SNAP_POINTS.half);
  }

  const isOpen = snapPoint !== TERMINAL_SNAP_POINTS.lowered;

  const value: TTerminalDrawer = {
    snapPoint,
    isOpen,
    selectedId,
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
