import { useEffect, useEffectEvent, useLayoutEffect, type ReactNode } from "react";
import type { TNavigationStyle, TUiConfig, TUiFont } from "@deveye/shared";
import { toast } from "@/components/ui/toast";
import { UiConfigContext } from "@/hooks/use-ui-config";
import { describeApiError } from "@/services/api/axios";
import { useApplyLook, useLiveUiConfig } from "@/services/ui-config";
import { measureBars, WIDE_WINDOW } from "@/utils/measure-bars";

const FONTS: Record<TUiFont, string> = {
  sans: '"Inter Variable", sans-serif',
  serif: 'Georgia, Cambria, "Times New Roman", serif',
  mono: 'ui-monospace, "Cascadia Code", Consolas, "DejaVu Sans Mono", monospace',
};

const NAVIGATION_WIDTHS: Record<TNavigationStyle, string> = {
  sidebar: "16rem",
  icons: "3.5rem",
  top: "0px",
  menu: "0px",
};

export function UiConfigProvider({ children }: { children: ReactNode }) {
  const state = useLiveUiConfig();
  const { config, css, error } = state;
  const { mutate: applyLook } = useApplyLook();

  useLayoutEffect(() => {
    const styles = new CSSStyleSheet();
    styles.replaceSync(toCss(config));
    document.adoptedStyleSheets.push(styles);

    return () => {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => sheet !== styles);
    };
  }, [config]);

  useLayoutEffect(() => {
    if (!css) return;
    const styles = new CSSStyleSheet();
    styles.replaceSync(css);
    // After the sheet above, also when only the config changes.
    document.adoptedStyleSheets.push(styles);

    return () => {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => sheet !== styles);
    };
  }, [config, css]);

  const resetLook = useEffectEvent((event: KeyboardEvent) => {
    if (!(event.ctrlKey && event.altKey && event.shiftKey && event.code === "KeyR")) return;

    event.preventDefault();
    event.stopPropagation();
    document.adoptedStyleSheets = [];
    applyLook(null, {
      onSuccess: () => toast.add({ title: "DevEye's own look is back", type: "success" }),
      onError: (failure) =>
        toast.add({
          title: "Couldn't reset the look",
          description: describeApiError(failure, "Something went wrong"),
          type: "error",
        }),
    });
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => resetLook(event);
    // Capturing, so the terminal doesn't get the key first.
    window.addEventListener("keydown", listener, { capture: true });
    return () => window.removeEventListener("keydown", listener, { capture: true });
  }, []);

  useEffect(() => {
    if (!error) return;

    const id = toast.add({
      title: "Your look has a mistake, so the last one was kept",
      description: error,
      type: "error",
    });
    return () => toast.close(id);
  }, [error]);

  return <UiConfigContext.Provider value={state}>{children}</UiConfigContext.Provider>;
}

function toCss({ colors, radius, font, glass, navigation, layout }: TUiConfig) {
  const insets = layout && measureBars(layout).page;
  const themes = (["light", "dark"] as const).map((theme) => {
    const variables = Object.entries(colors?.[theme] ?? {}).map(([name, color]) => `--${name}: ${color};`);
    const stops = glass?.[theme];
    if (stops) variables.push("--surface-opacity: 60%;");

    return [
      `:root.${theme} { ${variables.join(" ")} }`,
      stops
        ? `:root.${theme} body { background: linear-gradient(135deg, ${stops.join(", ")}) fixed var(--background); }`
        : "",
    ].join("\n");
  });

  return [
    ...themes,
    radius === undefined ? "" : `:root { --radius: ${radius}rem; }`,
    font ? `:root { font-family: ${FONTS[font]}; }` : "",
    navigation ? `:root { --navigation-width: ${NAVIGATION_WIDTHS[navigation]}; }` : "",
    navigation === "top" ? ":root { --breadcrumb-height: 2.75rem; }" : "",
    insets
      ? `@media ${WIDE_WINDOW} { :root { --header-height: ${insets.top}px; --status-bar-height: ${insets.bottom}px; --navigation-width: ${insets.left}px; --aside-width: ${insets.right}px; --breadcrumb-height: 0px; } }`
      : "",
  ].join("\n");
}
