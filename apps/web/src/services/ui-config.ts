import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { UI_CONFIG_EVENT, uiConfigSchema, type TUiConfigState } from "@deveye/shared";
import { api } from "./api/axios";
import { createAgentSocket } from "./api/socket";

const STORAGE_KEY = "deveye.ui-config";
const CSS_STORAGE_KEY = "deveye.ui-css";

// The last look, so DevEye doesn't start with its own look and then jump.
function readSavedConfig() {
  try {
    return uiConfigSchema.safeParse(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}")).data ?? {};
  } catch {
    return {};
  }
}

function readSavedCss() {
  try {
    return localStorage.getItem(CSS_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function useLiveUiConfig() {
  const [state, setState] = useState<TUiConfigState>(() => ({
    config: readSavedConfig(),
    css: readSavedCss(),
    error: null,
    folder: "",
    looks: [],
    mods: [],
  }));

  useEffect(() => {
    const socket = createAgentSocket();
    socket.on(UI_CONFIG_EVENT, (next: TUiConfigState) => {
      setState(next);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next.config));
        localStorage.setItem(CSS_STORAGE_KEY, next.css);
      } catch {}
    });

    return () => {
      socket.disconnect();
    };
  }, []);

  return state;
}

async function saveLook(name: string) {
  await api.post("/ui-config/looks", { name });
}

export function useSaveLook() {
  return useMutation({ mutationFn: saveLook });
}

async function applyLook(name: string | null) {
  await api.post("/ui-config/looks/apply", { name });
}

export function useApplyLook() {
  return useMutation({ mutationFn: applyLook });
}

async function removeLook(name: string) {
  await api.delete(`/ui-config/looks/${encodeURIComponent(name)}`);
}

async function removeMod(id: string) {
  await api.delete(`/ui-mods/${id}`);
}

export function useRemoveMod() {
  return useMutation({ mutationFn: removeMod });
}

export function useRemoveLook() {
  return useMutation({ mutationFn: removeLook });
}
