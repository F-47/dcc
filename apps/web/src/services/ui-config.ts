import { useEffect, useState } from "react";
import { UI_CONFIG_EVENT, uiConfigSchema, type TUiConfigState } from "@dcc/shared";
import { createAgentSocket } from "./api/socket";

const STORAGE_KEY = "dcc.ui-config";

// The last look, so DCC doesn't start with its own look and then jump.
function readSavedConfig() {
  try {
    return uiConfigSchema.safeParse(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}")).data ?? {};
  } catch {
    return {};
  }
}

export function useLiveUiConfig() {
  const [state, setState] = useState<TUiConfigState>(() => ({ config: readSavedConfig(), error: null, folder: "" }));

  useEffect(() => {
    const socket = createAgentSocket();
    socket.on(UI_CONFIG_EVENT, (next: TUiConfigState) => {
      setState(next);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next.config));
      } catch {}
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  return state;
}
