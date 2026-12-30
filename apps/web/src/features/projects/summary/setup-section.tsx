import { Wrench } from "lucide-react";
import type { ReactNode } from "react";
import type { TSetup } from "@deveye/shared";
import { Badge } from "@/components/ui/badge";
import SummarySection from "./summary-section";

type Props = {
  setup: TSetup;
};

function SetupSection({ setup: { tools, variables, services } }: Props) {
  const groups = [
    {
      title: "Install first",
      items: tools.map(({ name, version, use }) => ({ name, use, badge: version })),
    },
    {
      title: "Environment variables",
      items: variables.map(({ name, use, isRequired }) => ({
        name: <code className="text-xs break-all">{name}</code>,
        use,
        badge: isRequired ? "Required" : null,
      })),
    },
    {
      title: "Ports and services",
      items: services.map(({ name, port, use }) => ({ name, use, badge: port === null ? null : `Port ${port}` })),
    },
  ].filter(({ items }) => items.length > 0);

  return (
    <SummarySection title="Setup" icon={Wrench}>
      {groups.length === 0 && <p className="text-muted-foreground px-4 py-3">Nothing special is needed.</p>}
      <div className="divide-border divide-y">
        {groups.map(({ title, items }) => (
          <div key={title} className="px-4 py-3">
            <h3 className="text-muted-foreground mb-2 text-xs font-medium">{title}</h3>
            <ul className="space-y-2.5">
              {items.map((item, index) => (
                <SetupItem key={index} {...item} />
              ))}
            </ul>
          </div>
        ))}
      </div>
    </SummarySection>
  );
}

type TSetupItemProps = {
  name: ReactNode;
  use: string;
  badge: string | null;
};

function SetupItem({ name, use, badge }: TSetupItemProps) {
  return (
    <li>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-medium">{name}</span>
        {badge && <Badge variant="outline">{badge}</Badge>}
      </div>
      <p className="text-muted-foreground">{use}</p>
    </li>
  );
}

export default SetupSection;
