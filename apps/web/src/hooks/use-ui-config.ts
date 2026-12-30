import { createContext, useContext } from "react";
import type { TUiConfigState } from "@deveye/shared";

export const UiConfigContext = createContext<TUiConfigState | null>(null);

export function useUiConfig() {
  const context = useContext(UiConfigContext);
  if (!context) throw new Error("useUiConfig must be used within a UiConfigProvider");
  return context;
}
