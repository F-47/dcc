import { BookOpen, Compass, Layers, SquareTerminal } from "lucide-react";
import { Link } from "react-router";
import type { TProjectSummary } from "@deveye/shared";
import CopyTextButton from "@/components/copy-text-button";
import { toCodeUrl } from "@/utils/code-url";
import RunCommandButton from "./run-command-button";
import SetupSection from "./setup-section";
import SummarySection from "./summary-section";

type Props = {
  projectId: string;
  summary: TProjectSummary;
};

function OverviewTab({ projectId, summary: { overview, stack, run, startHere = [], setup } }: Props) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="space-y-4">
        <SummarySection title="About" icon={BookOpen}>
          <p className="max-w-[75ch] p-4 text-base leading-7 whitespace-pre-wrap">{overview}</p>
        </SummarySection>

        {startHere.length > 0 && (
          <SummarySection title="Start here" icon={Compass} iconClassName="text-primary">
            <ol className="divide-border divide-y">
              {startHere.map(({ path, reason }, index) => (
                <li key={path} className="flex gap-3 px-4 py-3">
                  <span className="text-muted-foreground w-4 shrink-0 text-right tabular-nums">{index + 1}</span>
                  <div className="min-w-0 space-y-0.5">
                    <Link
                      to={toCodeUrl(projectId, path)}
                      className="text-primary font-mono text-sm break-all hover:underline"
                    >
                      {path}
                    </Link>
                    <p className="text-muted-foreground">{reason}</p>
                  </div>
                </li>
              ))}
            </ol>
          </SummarySection>
        )}

        {run.length > 0 && (
          <SummarySection title="How to run it" icon={SquareTerminal}>
            <ol className="divide-border divide-y">
              {run.map(({ command, description }, index) => (
                <li key={index} className="flex items-start justify-between gap-3 px-4 py-3">
                  <div className="min-w-0 space-y-1.5">
                    <CopyTextButton text={command} copiedTitle="Command copied" />
                    <p className="text-muted-foreground">{description}</p>
                  </div>
                  <RunCommandButton projectId={projectId} command={command} />
                </li>
              ))}
            </ol>
          </SummarySection>
        )}
      </div>

      <div className="space-y-4">
        {setup && <SetupSection setup={setup} />}

        {stack.length > 0 && (
          <SummarySection title="Stack" icon={Layers}>
            <ul className="divide-border divide-y">
              {stack.map(({ name, use }) => (
                <li key={name} className="px-4 py-2.5">
                  <p className="font-medium">{name}</p>
                  <p className="text-muted-foreground">{use}</p>
                </li>
              ))}
            </ul>
          </SummarySection>
        )}
      </div>
    </div>
  );
}

export default OverviewTab;
