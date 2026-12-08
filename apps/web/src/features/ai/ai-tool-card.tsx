import { CheckCircle2, Download, ExternalLink } from "lucide-react";
import type { TAiTool } from "@dcc/shared";
import CopyTextButton from "@/components/copy-text-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

type Props = {
  tool: TAiTool;
  installing: boolean;
  onInstall: () => void;
};

function AiToolCard({ tool, installing, onInstall }: Props) {
  return (
    <Card className="gap-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium">{tool.name}</p>
          <p className="text-muted-foreground font-mono text-xs">{tool.command}</p>
        </div>
        {tool.installed ? (
          <Badge variant="secondary" className="gap-1">
            <CheckCircle2 className="size-3 text-emerald-500" />
            {tool.version ? `v${tool.version}` : "Installed"}
          </Badge>
        ) : (
          <Badge variant="outline">Not installed</Badge>
        )}
      </div>

      {tool.installed ? (
        <p className="text-muted-foreground truncate font-mono text-xs" title={tool.path ?? undefined}>
          {tool.path}
        </p>
      ) : (
        <div className="space-y-2">
          <CopyTextButton text={tool.installCommand} copiedTitle="Install command copied" />
          <Button size="sm" onClick={onInstall} disabled={installing}>
            <Download className="size-4" />
            {installing ? "Opening terminal…" : "Install in a terminal"}
          </Button>
        </div>
      )}

      <a
        href={tool.docsUrl}
        target="_blank"
        rel="noreferrer"
        className="text-muted-foreground hover:text-foreground inline-flex w-fit items-center gap-1 text-xs"
      >
        Docs
        <ExternalLink className="size-3" />
      </a>
    </Card>
  );
}

export default AiToolCard;
