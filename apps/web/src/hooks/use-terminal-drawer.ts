import { createContext, useContext } from "react";
import type { TTerminalAlertKind } from "@deveye/shared";

export const TERMINAL_SNAP_POINTS = { lowered: "40px", half: 0.45, full: 1 } as const;

export type TTerminalSnapPoint = (typeof TERMINAL_SNAP_POINTS)[keyof typeof TERMINAL_SNAP_POINTS];

export type TTerminalDrawer = {
  snapPoint: TTerminalSnapPoint;
  isOpen: boolean;
  selectedId: string | null;
  leftId: string | null;
  rightId: string | null;
  alerts: ReadonlyMap<string, TTerminalAlertKind>;
  clearAlert: (sessionId: string) => void;
  setSnapPoint: (snapPoint: TTerminalSnapPoint) => void;
  toggle: () => void;
  close: () => void;
  show: (sessionId: string) => void;
  select: (sessionId: string) => void;
  split: (leftId: string, rightId: string) => void;
  unsplit: (keptId: string) => void;
};

export const TerminalDrawerContext = createContext<TTerminalDrawer | null>(null);

export function useTerminalDrawer() {
  const context = useContext(TerminalDrawerContext);
  if (!context) throw new Error("useTerminalDrawer must be used within a TerminalDrawerProvider");
  return context;
}
