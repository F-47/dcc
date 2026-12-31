import { useEffect, useLayoutEffect, type ReactNode } from "react";
import type { TNavigationStyle, TUiConfig, TUiFont } from "@deveye/shared";
import { toast } from "@/components/ui/toast";
import { UiConfigContext } from "@/hooks/use-ui-config";
import { useLiveUiConfig } from "@/services/ui-config";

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
  const { config, error } = state;

  useLayoutEffect(() => {
    const styles = new CSSStyleSheet();
    styles.replaceSync(toCss(config));
    document.adoptedStyleSheets.push(styles);

    return () => {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => sheet !== styles);
    };
  }, [config]);

  useEffect(() => {
    if (!error) return;

    const id = toast.add({
      title: "ui.json has a mistake, so your last look was kept",
      description: error,
      type: "error",
    });
    return () => toast.close(id);
  }, [error]);

  return <UiConfigContext.Provider value={state}>{children}</UiConfigContext.Provider>;
}

function toCss({ colors, radius, font, glass, navigation }: TUiConfig) {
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
  ].join("\n");
}
