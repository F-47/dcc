import { createContext, useContext } from "react";

export const TERMINAL_SNAP_POINTS = { lowered: "40px", half: 0.45, full: 1 } as const;

export type TTerminalSnapPoint = (typeof TERMINAL_SNAP_POINTS)[keyof typeof TERMINAL_SNAP_POINTS];

export type TTerminalDrawer = {
  snapPoint: TTerminalSnapPoint;
  isOpen: boolean;
  selectedId: string | null;
  setSnapPoint: (snapPoint: TTerminalSnapPoint) => void;
  toggle: () => void;
  close: () => void;
  show: (sessionId: string) => void;
};

export const TerminalDrawerContext = createContext<TTerminalDrawer | null>(null);

export function useTerminalDrawer() {
  const context = useContext(TerminalDrawerContext);
  if (!context) throw new Error("useTerminalDrawer must be used within a TerminalDrawerProvider");
  return context;
}
