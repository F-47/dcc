import { useSuspenseQuery } from "@tanstack/react-query";
import { cn } from "cn";
import { Maximize2, ZoomIn, ZoomOut } from "lucide-react";
import { useId, useState, type CSSProperties, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useTheme } from "@/hooks/use-theme";

type Props = {
  title: string;
  source: string;
  // Shown above the diagram, such as a legend.
  children?: ReactNode;
};

// Mermaid can't read the app's oklch colors, so these repeat the theme in hex.
const COLORS = {
  light: {
    surface: "#ffffff",
    node: "#e6ecf8",
    group: "#f4f7fd",
    border: "#93a3c0",
    line: "#52607d",
    text: "#101a30",
    app: "#1d5fc4",
    storage: "#0c7a70",
    external: "#b0346f",
  },
  dark: {
    surface: "#121b33",
    node: "#1c2745",
    group: "#16203b",
    border: "#465887",
    line: "#9dabc9",
    text: "#eef3ff",
    app: "#6db8ff",
    storage: "#5fd9c4",
    external: "#f2a0c4",
  },
};

function withKindColors(source: string, colors: (typeof COLORS)["light"]) {
  if (!source.startsWith("flowchart")) return source;

  const classes = (["app", "storage", "external"] as const).map((kind) => `classDef ${kind} stroke:${colors[kind]}`);
  return [source, ...classes].join("\n");
}

async function renderDiagram(id: string, source: string, isDark: boolean) {
  const { default: mermaid } = await import("mermaid");
  const colors = isDark ? COLORS.dark : COLORS.light;

  mermaid.initialize({
    startOnLoad: false,
    securityLevel: "strict",
    suppressErrorRendering: true,
    theme: "base",
    // The default look draws over the colors below.
    look: "classic",
    themeVariables: {
      darkMode: isDark,
      background: colors.surface,
      mainBkg: colors.node,
      primaryColor: colors.node,
      primaryBorderColor: colors.border,
      primaryTextColor: colors.text,
      textColor: colors.text,
      lineColor: colors.line,
      clusterBkg: colors.group,
      clusterBorder: colors.border,
      edgeLabelBackground: colors.surface,
      tertiaryColor: colors.surface,
      sequenceNumberColor: colors.surface,
      signalColor: colors.line,
      signalTextColor: colors.text,
      actorLineColor: colors.border,
      rowOdd: colors.surface,
      rowEven: colors.group,
    },
    fontFamily: "Inter Variable, sans-serif",
    flowchart: { useMaxWidth: false, nodeSpacing: 30, rankSpacing: 36 },
    er: { useMaxWidth: false },
    sequence: { useMaxWidth: false, mirrorActors: false },
  });

  // Mermaid measures the diagram in the page, which would add scrollbars unless it's taken out of the layout.
  const container = document.createElement("div");
  container.className = "invisible fixed top-0 left-0";
  document.body.append(container);

  try {
    return (await mermaid.render(id, withKindColors(source, colors), container)).svg;
  } finally {
    container.remove();
  }
}

// Mermaid always writes a viewBox: "x y width height".
function widthOf(svg: string) {
  return Number(/viewBox="\S+ \S+ (\S+)/.exec(svg)?.[1] ?? 0);
}

// Suspends until it is drawn, so the tab around it can appear all at once.
function MermaidDiagram({ title, source, children }: Props) {
  const id = `diagram-${useId().replace(/\W/g, "")}`;
  const [isZoomed, setIsZoomed] = useState(false);
  const { theme } = useTheme();
  const isDark = theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);

  const { data: svg } = useSuspenseQuery({
    queryKey: ["diagram", source, isDark],
    // Null instead of an error, so a diagram that fails doesn't take the rest of the tab with it.
    queryFn: () => renderDiagram(id, source, isDark).catch(() => null),
    staleTime: Infinity,
  });

  if (!svg) return <p className="text-destructive">This diagram couldn't be drawn.</p>;

  return (
    <Dialog>
      <div className="bg-card overflow-hidden rounded-xl border">
        <div className="flex items-center justify-between gap-4 border-b py-2 pr-2 pl-4">
          <div className="min-w-0">{children}</div>
          <DialogTrigger render={<Button variant="outline" size="sm" className="shrink-0" />}>
            <Maximize2 className="size-3.5" />
            Full size
          </DialogTrigger>
        </div>
        {/* Fits the width, but scrolls sideways before the text gets too small to read. */}
        <div
          role="img"
          aria-label={title}
          tabIndex={0}
          style={{ "--diagram-width": `${widthOf(svg)}px` } as CSSProperties}
          className="focus-visible:ring-ring/50 overflow-x-auto p-4 outline-none focus-visible:ring-[3px] focus-visible:ring-inset [&_svg]:mx-auto [&_svg]:h-auto [&_svg]:w-full [&_svg]:max-w-(--diagram-width) [&_svg]:min-w-[calc(var(--diagram-width)*0.7)] [&_svg]:overflow-visible"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      </div>

      <DialogContent className="h-[92vh] max-h-none grid-rows-[auto_minmax(0,1fr)] sm:max-w-[96vw]">
        <DialogHeader className="flex-row items-center gap-3">
          <DialogTitle>{title}</DialogTitle>
          <Button variant="outline" size="sm" onClick={() => setIsZoomed(!isZoomed)}>
            {isZoomed ? <ZoomOut className="size-3.5" /> : <ZoomIn className="size-3.5" />}
            {isZoomed ? "Fit to window" : "Zoom in"}
          </Button>
        </DialogHeader>
        <div
          role="img"
          aria-label={title}
          tabIndex={0}
          className={cn(
            "overflow-auto [&_svg]:mx-auto",
            isZoomed ? "[&_svg]:max-w-none" : "[&_svg]:h-auto [&_svg]:max-h-full [&_svg]:max-w-full",
          )}
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      </DialogContent>
    </Dialog>
  );
}

export default MermaidDiagram;
