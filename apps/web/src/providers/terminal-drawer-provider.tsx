import { useState, type ReactNode } from "react";
import {
  TERMINAL_SNAP_POINTS,
  TerminalDrawerContext,
  type TTerminalDrawer,
  type TTerminalSnapPoint,
} from "@/hooks/use-terminal-drawer";

export function TerminalDrawerProvider({ children }: { children: ReactNode }) {
  const [snapPoint, setSnapPoint] = useState<TTerminalSnapPoint>(TERMINAL_SNAP_POINTS.lowered);
  const [raisedSnapPoint, setRaisedSnapPoint] = useState<TTerminalSnapPoint>(TERMINAL_SNAP_POINTS.half);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const isOpen = snapPoint !== TERMINAL_SNAP_POINTS.lowered;

  const moveTo = (next: TTerminalSnapPoint) => {
    setSnapPoint(next);
    if (next !== TERMINAL_SNAP_POINTS.lowered) setRaisedSnapPoint(next);
  };

  const value: TTerminalDrawer = {
    snapPoint,
    isOpen,
    selectedId,
    setSnapPoint: moveTo,
    toggle: () => moveTo(isOpen ? TERMINAL_SNAP_POINTS.lowered : raisedSnapPoint),
    close: () => moveTo(TERMINAL_SNAP_POINTS.lowered),
    show: (sessionId) => {
      setSelectedId(sessionId);
      if (!isOpen) moveTo(raisedSnapPoint);
    },
  };

  return <TerminalDrawerContext.Provider value={value}>{children}</TerminalDrawerContext.Provider>;
}
