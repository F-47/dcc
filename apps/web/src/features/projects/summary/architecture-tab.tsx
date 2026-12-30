import { cn } from "cn";
import { AppWindow, Box, Cloud, Database, type LucideIcon } from "lucide-react";
import type { TArchitecture } from "@deveye/shared";
import { groupParts, type TPartKind } from "./architecture-groups";
import { toArchitectureDiagram } from "./diagram-source";
import MermaidDiagram from "./mermaid-diagram";
import SummarySection from "./summary-section";

// The colors match the outlines in the diagram.
const KINDS: Record<TPartKind, { label: string; icon: LucideIcon; className: string }> = {
  app: { label: "App", icon: AppWindow, className: "text-chart-1" },
  module: { label: "Module", icon: Box, className: "text-muted-foreground" },
  storage: { label: "Storage", icon: Database, className: "text-chart-3" },
  external: { label: "External", icon: Cloud, className: "text-chart-4" },
};

type Props = {
  architecture: TArchitecture;
};

function ArchitectureTab({ architecture }: Props) {
  const usedKinds = new Set(architecture.parts.map(({ kind }) => kind));

  return (
    <div className="space-y-4">
      <MermaidDiagram title="Architecture" source={toArchitectureDiagram(architecture)}>
        <ul className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {Object.entries(KINDS).map(
            ([kind, { label, icon: Icon, className }]) =>
              usedKinds.has(kind as TPartKind) && (
                <li key={kind} className="flex items-center gap-1.5">
                  <Icon className={cn("size-3.5", className)} />
                  {label}
                </li>
              ),
          )}
        </ul>
      </MermaidDiagram>

      <div className="gap-4 lg:columns-2">
        {groupParts(architecture.parts).map(({ key, title, parts }) => (
          <SummarySection key={key} title={title} count={parts.length} className="mb-4 break-inside-avoid">
            <ul className="divide-border divide-y">
              {parts.map(({ name, kind, path, role }) => {
                const { label, icon: Icon, className } = KINDS[kind];

                return (
                  <li key={name} className="flex gap-3 px-4 py-3">
                    <Icon aria-label={label} className={cn("mt-0.5 size-4 shrink-0", className)} />
                    <div className="min-w-0 space-y-0.5">
                      <p className="font-medium">{name}</p>
                      <p className="text-muted-foreground">{role}</p>
                      {path && <code className="text-muted-foreground block text-xs break-all">{path}</code>}
                    </div>
                  </li>
                );
              })}
            </ul>
          </SummarySection>
        ))}
      </div>
    </div>
  );
}

export default ArchitectureTab;
