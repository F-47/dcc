import { Bot, Copy } from "lucide-react";
import { AI_TOOL_NAMES } from "@deveye/shared";
import SectionError from "@/components/states/section-error";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import AiToolIcon from "@/features/ai/tools/ai-tool-icon";
import { useGetAiTools } from "@/services/ai/ai";
import { useChangeMcpAccess, useGetMcpAccess } from "@/services/ai/ai-mcp";
import { describeApiError } from "@/services/api/axios";
import { copyText } from "@/utils/clipboard";

function DeveyeMcpCard() {
  const accessQuery = useGetMcpAccess();
  const toolsQuery = useGetAiTools();
  const changeMutation = useChangeMcpAccess();

  if (accessQuery.isPending) return <Skeleton className="h-24 rounded-xl" />;
  if (accessQuery.isError) {
    return (
      <SectionError
        error={accessQuery.error}
        fallback="Couldn't read DevEye's MCP server"
        onRetry={() => accessQuery.refetch()}
      />
    );
  }

  const { url, token, isLookOnly, connectedTools } = accessQuery.data;
  const isBusy = changeMutation.isPending;
  const installedTools = toolsQuery.data?.filter(({ installed }) => installed) ?? [];

  const change = (next: Parameters<typeof changeMutation.mutate>[0]) =>
    changeMutation.mutate(next, {
      onSuccess: () => {
        if (next.kind !== "connection") return;
        toast.add({
          title: `${AI_TOOL_NAMES[next.tool]} ${next.isOn ? "connected" : "disconnected"}`,
          description: "Restart it if it's already open.",
          type: "success",
        });
      },
      onError: (error) =>
        toast.add({
          title: "Couldn't change DevEye's MCP server",
          description: describeApiError(error, "Try again."),
          type: "error",
        }),
    });

  const setup = JSON.stringify({
    mcpServers: { deveye: { type: "http", url, headers: { Authorization: `Bearer ${token}` } } },
  });
  const prompt = `Add this MCP server to your own MCP settings, for all projects. Keep the servers that are already there, and change the format if your settings file uses another one:

${setup}

The server is called "deveye" and runs on this computer. It lets you ${isLookOnly ? "see" : "see and manage"} my projects, dev servers, logs and todos in DevEye. The token is private, so don't put it in a project file or in Git. Tell me if I have to restart you to use it.`;

  return (
    <section className="divide-y rounded-xl border">
      <div className="flex items-start justify-between gap-4 p-4">
        <div className="space-y-1">
          <h2 id="deveye-mcp-title" className="font-medium">
            Let AI tools use DevEye
          </h2>
          <p className="text-muted-foreground text-sm">
            They can see your projects, Git and Docker status, logs and todos, run dev servers, tests and your saved
            workflows, and add or complete todos. Turning this off disconnects every tool.
          </p>
        </div>
        <Switch
          aria-labelledby="deveye-mcp-title"
          checked={Boolean(token)}
          disabled={isBusy}
          onCheckedChange={(isOn) => change({ kind: "access", isOn })}
        />
      </div>

      {token && (
        <>
          <div className="flex items-center justify-between gap-4 p-4">
            <div>
              <h3 id="deveye-mcp-look-only" className="text-sm font-medium">
                Look only
              </h3>
              <p className="text-muted-foreground text-sm">
                AI tools can read, but not start, stop or change anything.
              </p>
            </div>
            <Switch
              aria-labelledby="deveye-mcp-look-only"
              checked={isLookOnly}
              disabled={isBusy}
              onCheckedChange={(isOn) => change({ kind: "look-only", isOn })}
            />
          </div>
          <ul className="space-y-2 p-4">
            {installedTools.map(({ id }) => {
              const isConnected = connectedTools.includes(id);

              return (
                <li key={id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="flex items-center gap-2">
                    <AiToolIcon tool={id} />
                    {AI_TOOL_NAMES[id]}
                    {isConnected && <span className="text-success text-xs">Connected</span>}
                  </span>
                  <Button
                    size="sm"
                    variant={isConnected ? "ghost" : "outline"}
                    aria-label={`${isConnected ? "Disconnect" : "Connect"} ${AI_TOOL_NAMES[id]}`}
                    disabled={isBusy}
                    onClick={() => change({ kind: "connection", tool: id, isOn: !isConnected })}
                  >
                    {isConnected ? "Disconnect" : "Connect"}
                  </Button>
                </li>
              );
            })}
            <li className="text-muted-foreground flex items-center justify-between gap-2 text-sm">
              Another tool
              <span className="flex flex-wrap justify-end gap-2">
                <Button size="sm" variant="outline" onClick={() => copyText(prompt, "Prompt copied with your token")}>
                  <Bot /> Copy prompt
                </Button>
                <Button size="sm" variant="outline" onClick={() => copyText(setup, "Copied with your token")}>
                  <Copy /> Copy setup
                </Button>
              </span>
            </li>
            <li className="text-muted-foreground text-xs">
              Paste the prompt into an AI tool's chat, or the setup into its settings file.
            </li>
          </ul>
        </>
      )}
    </section>
  );
}

export default DeveyeMcpCard;
