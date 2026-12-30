import { createContext, useContext } from "react";
import type { TUiCommand } from "@deveye/shared";

export type TCommandRunner = {
  runningId: string | null;
  run: (command: TUiCommand) => void;
};

export const CommandRunnerContext = createContext<TCommandRunner | null>(null);

export function useCommandRunner() {
  const context = useContext(CommandRunnerContext);
  if (!context) throw new Error("useCommandRunner must be used within a CommandRunnerProvider");
  return context;
}
