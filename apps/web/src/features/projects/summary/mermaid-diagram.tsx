import { useQuery } from "@tanstack/react-query";
import { cn } from "cn";
import { Loader2, Maximize2, ZoomIn, ZoomOut } from "lucide-react";
import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useTheme } from "@/providers/theme-provider";

type Props = {
  title: string;
  source: string;
};

async function renderDiagram(id: string, source: string, isDark: boolean) {
  const { default: mermaid } = await import("mermaid");
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: "strict",
    suppressErrorRendering: true,
    theme: isDark ? "dark" : "default",
    themeVariables: isDark
      ? { clusterBkg: "#26242f", clusterBorder: "#4b4660" }
      : { clusterBkg: "#f5f3fb", clusterBorder: "#cfc8e6" },
    fontFamily: "Inter Variable, sans-serif",
    flowchart: { useMaxWidth: false },
    er: { useMaxWidth: false },
    sequence: { useMaxWidth: false, mirrorActors: false },
  });

  return (await mermaid.render(id, source)).svg;
}

function MermaidDiagram({ title, source }: Props) {
  const id = `diagram-${useId().replace(/\W/g, "")}`;
  const [isZoomed, setIsZoomed] = useState(false);
  const { theme } = useTheme();
  const isDark = theme === "dark" || (theme === "system" && matchMedia("(prefers-color-scheme: dark)").matches);

  const { data: svg, isError } = useQuery({
    queryKey: ["diagram", source, isDark],
    queryFn: () => renderDiagram(id, source, isDark),
    staleTime: Infinity,
    retry: false,
  });

  if (isError) return <p className="text-destructive">This diagram couldn't be drawn.</p>;
  if (!svg) return <Loader2 className="text-muted-foreground mx-auto my-16 size-5 animate-spin" aria-label="Drawing" />;

  return (
    <Dialog>
      <div className="bg-background relative rounded-lg border p-4">
        <div
          role="img"
          aria-label={title}
          className="[&_svg]:mx-auto [&_svg]:h-auto [&_svg]:max-h-[60vh] [&_svg]:max-w-full"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
        <DialogTrigger render={<Button variant="outline" size="sm" className="absolute top-2 right-2" />}>
          <Maximize2 className="size-3.5" />
          Full size
        </DialogTrigger>
      </div>

      <DialogContent className="h-[92vh] grid-rows-[auto_minmax(0,1fr)] sm:max-w-[96vw]">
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
