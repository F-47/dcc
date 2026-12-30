import { Tabs } from "@base-ui/react/tabs";
import { startTransition, useState } from "react";
import type { TFlow } from "@deveye/shared";
import { toFlowDiagram } from "./diagram-source";
import MermaidDiagram from "./mermaid-diagram";

type Props = {
  flows: TFlow[];
};

function FlowsTab({ flows }: Props) {
  const [selected, setSelected] = useState(0);

  if (flows.length === 0) {
    return <p className="text-muted-foreground rounded-xl border p-4">No key flows were found in this project.</p>;
  }

  return (
    // The transition keeps the current flow on screen until the next one is drawn.
    <Tabs.Root
      value={selected}
      onValueChange={(value: number) => startTransition(() => setSelected(value))}
      className="space-y-4"
    >
      <Tabs.List aria-label="Key flows" className="flex flex-wrap gap-2">
        {flows.map(({ name, steps }, index) => (
          <Tabs.Tab
            key={index}
            value={index}
            className="bg-card hover:bg-muted focus-visible:ring-ring/50 data-active:border-primary data-active:bg-accent data-active:text-accent-foreground rounded-lg border px-3 py-2 text-left outline-none focus-visible:ring-[3px]"
          >
            <span className="block font-medium">{name}</span>
            <span className="text-muted-foreground block text-xs">{steps.length} steps</span>
          </Tabs.Tab>
        ))}
      </Tabs.List>

      {flows.map((flow, index) => (
        <Tabs.Panel key={index} value={index} className="min-w-0 space-y-3 outline-none">
          <div className="space-y-1">
            <h2 className="text-base font-semibold">{flow.name}</h2>
            <p className="text-muted-foreground max-w-[75ch]">{flow.description}</p>
          </div>
          <MermaidDiagram title={flow.name} source={toFlowDiagram(flow)}>
            <p className="text-muted-foreground text-xs">Solid lines are requests, dashed lines are replies.</p>
          </MermaidDiagram>
        </Tabs.Panel>
      ))}
    </Tabs.Root>
  );
}

export default FlowsTab;
