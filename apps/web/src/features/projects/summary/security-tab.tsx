import { ArrowLeftRight, KeyRound, ShieldCheck, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import type { TSecurity } from "@deveye/shared";
import LimitationActions from "./limitation-actions";
import SummarySection from "./summary-section";

type Props = {
  projectId: string;
  security: TSecurity;
};

function SecurityTab({ projectId, security: { access, mechanisms, limitations, trustBoundaries } }: Props) {
  return (
    <div className="space-y-4">
      <p className="text-muted-foreground">
        A description of what the AI tool found while reading the code, not a security review.
      </p>

      <SummarySection title="Sign-in and access" icon={KeyRound} iconClassName="text-primary">
        <p className="max-w-[90ch] p-4 text-base leading-7">{access}</p>
      </SummarySection>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-2">
        <SummarySection title="Protections" icon={ShieldCheck} iconClassName="text-success" count={mechanisms.length}>
          <SecurityPoints points={mechanisms} className="divide-border divide-y" />
        </SummarySection>

        <SummarySection
          title="Known limitations"
          icon={TriangleAlert}
          iconClassName="text-warning"
          count={limitations.length}
        >
          <SecurityPoints
            points={limitations}
            className="divide-border divide-y"
            renderActions={(point) => <LimitationActions projectId={projectId} {...point} />}
          />
        </SummarySection>
      </div>

      <SummarySection title="Trust boundaries" icon={ArrowLeftRight} count={trustBoundaries.length}>
        <SecurityPoints points={trustBoundaries} className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-2" />
      </SummarySection>
    </div>
  );
}

type TSecurityPointsProps = {
  points: TSecurity["mechanisms"];
  className: string;
  renderActions?: (point: TSecurity["mechanisms"][number]) => ReactNode;
};

function SecurityPoints({ points, className, renderActions }: TSecurityPointsProps) {
  if (points.length === 0) return <p className="text-muted-foreground px-4 py-3">None found.</p>;

  return (
    <ul className={className}>
      {points.map((point) => (
        <li key={point.name} className="space-y-0.5 px-4 py-3">
          <p className="font-medium">{point.name}</p>
          <p className="text-muted-foreground">{point.description}</p>
          {renderActions?.(point)}
        </li>
      ))}
    </ul>
  );
}

export default SecurityTab;
