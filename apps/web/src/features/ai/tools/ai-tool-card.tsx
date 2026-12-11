import { CheckCircle2, Download, ExternalLink, SquareTerminal } from "lucide-react";
import type { ReactNode } from "react";
import type { TAiPlan, TAiTool } from "@dcc/shared";
import CopyTextButton from "@/components/copy-text-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { toast } from "@/components/ui/toast";
import { useTerminalDrawer } from "@/hooks/use-terminal-drawer";
import { useStartTerminal } from "@/services/ai-terminals";
import { describeApiError } from "@/services/axios";
import { formatDate } from "@/utils/date";
import AiToolAlerts from "./ai-tool-alerts";
import AiToolIcon from "./ai-tool-icon";

type Props = {
  tool: TAiTool;
  plan: TAiPlan | null;
  installing: boolean;
  onInstall: () => void;
  children: ReactNode;
};

function AiToolCard({ tool, plan, installing, onInstall, children }: Props) {
  return (
    <Card className="gap-4 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <AiToolIcon tool={tool.id} />
          <div className="min-w-0">
            <p className="font-medium">{tool.name}</p>
            <p className="text-muted-foreground font-mono text-xs">{tool.command}</p>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          {tool.installed ? (
            <Badge variant="secondary" className="gap-1">
              <CheckCircle2 className="size-3 text-emerald-500" />
              {tool.version ? `v${tool.version}` : "Installed"}
            </Badge>
          ) : (
            <Badge variant="outline">Not installed</Badge>
          )}
          {plan && (
            <Badge variant="outline" title={plan.since ? `Since ${formatDate(plan.since, "date")}` : undefined}>
              {plan.label} plan
            </Badge>
          )}
        </div>
      </div>

      {tool.installed ? (
        children
      ) : (
        <div className="space-y-2">
          <CopyTextButton text={tool.installCommand} copiedTitle="Install command copied" />
          <Button size="sm" onClick={onInstall} disabled={installing}>
            <Download className="size-4" />
            {installing ? "Opening terminal…" : "Install in a terminal"}
          </Button>
        </div>
      )}

      {tool.installed && <AiToolAlerts tool={tool.id} />}

      <div className="mt-auto flex items-center justify-between gap-3 border-t pt-3">
        {tool.installed ? <AiToolOpenButton tool={tool} /> : <span />}
        <a
          href={tool.docsUrl}
          target="_blank"
          rel="noreferrer"
          className="text-muted-foreground hover:text-foreground inline-flex shrink-0 items-center gap-1 text-xs"
        >
          Docs
          <ExternalLink className="size-3" />
        </a>
      </div>
    </Card>
  );
}

function AiToolOpenButton({ tool }: { tool: TAiTool }) {
  const drawer = useTerminalDrawer();
  const startMutation = useStartTerminal();

  const open = () =>
    startMutation.mutate(
      { projectId: null, tool: tool.id, cols: 120, rows: 30 },
      {
        onSuccess: (session) => drawer.show(session.id),
        onError: (error) =>
          toast.add({
            title: `Couldn't open ${tool.name}`,
            description: describeApiError(error, "Something went wrong"),
            type: "error",
          }),
      },
    );

  return (
    <Button
      size="sm"
      variant="outline"
      title={`Start ${tool.name} in a terminal in your home folder`}
      onClick={open}
      disabled={startMutation.isPending}
    >
      <SquareTerminal className="size-4" />
      {startMutation.isPending ? "Opening…" : "Open"}
    </Button>
  );
}

export default AiToolCard;
