import { CheckCircle2, Download, ExternalLink } from "lucide-react";
import type { ReactNode } from "react";
import type { TAiPlan, TAiTool } from "@dcc/shared";
import CopyTextButton from "@/components/copy-text-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatDate } from "@/utils/date";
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

      <div className="mt-auto flex items-center justify-between gap-3 border-t pt-3">
        <p className="text-muted-foreground min-w-0 truncate font-mono text-xs" title={tool.path ?? undefined}>
          {tool.path}
        </p>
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

export default AiToolCard;
