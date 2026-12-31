import { useSyncExternalStore } from "react";
import type { TLayoutBar } from "@deveye/shared";
import { WIDE_WINDOW } from "@/utils/measure-bars";
import { useUiConfig } from "./use-ui-config";

function subscribe(onChange: () => void) {
  const query = matchMedia(WIDE_WINDOW);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

const isWide = () => matchMedia(WIDE_WINDOW).matches;
const ignoreWidth = () => () => {};
const isNotNeeded = () => false;

export function useCustomLayout(): TLayoutBar[] | null {
  const { layout } = useUiConfig().config;
  const isShown = useSyncExternalStore(layout ? subscribe : ignoreWidth, layout ? isWide : isNotNeeded);

  return layout && isShown ? layout : null;
}
