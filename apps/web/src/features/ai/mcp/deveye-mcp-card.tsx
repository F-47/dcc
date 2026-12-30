import { Copy } from "lucide-react";
import { AI_TOOL_IDS, AI_TOOL_NAMES } from "@deveye/shared";
import SectionError from "@/components/states/section-error";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/components/ui/toast";
import { useGetMcpAccess, useSetMcpAccess } from "@/services/ai/ai-mcp";
import { describeApiError } from "@/services/api/axios";
import { copyText } from "@/utils/clipboard";
import { deveyeMcpSetup } from "./deveye-mcp-setup";

const HIDDEN_TOKEN = "••••••••";

function DeveyeMcpCard() {
  const accessQuery = useGetMcpAccess();
  const setAccess = useSetMcpAccess();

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

  const { url, token } = accessQuery.data;

  return (
    <section className="space-y-4 rounded-xl border p-4">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <h2 id="deveye-mcp-title" className="font-medium">
            Let AI tools use DevEye
          </h2>
          <p className="text-muted-foreground text-sm">
            They can see your projects, Git status, dev server logs and todos, start and stop dev servers, and add or
            complete todos. Turning this off disconnects every tool, and turning it on again makes a new token.
          </p>
        </div>
        <Switch
          aria-labelledby="deveye-mcp-title"
          checked={Boolean(token)}
          disabled={setAccess.isPending}
          onCheckedChange={(isOn) =>
            setAccess.mutate(isOn, {
              onError: (error) =>
                toast.add({
                  title: "Couldn't change DevEye's MCP server",
                  description: describeApiError(error, "Try again."),
                  type: "error",
                }),
            })
          }
        />
      </div>

      {token && (
        <Tabs defaultValue={AI_TOOL_IDS[0]}>
          <TabsList>
            {AI_TOOL_IDS.map((tool) => (
              <TabsTrigger key={tool} value={tool}>
                {AI_TOOL_NAMES[tool]}
              </TabsTrigger>
            ))}
          </TabsList>
          {AI_TOOL_IDS.map((tool) => {
            const { hint, text } = deveyeMcpSetup(tool, url, token);

            return (
              <TabsContent key={tool} value={tool} className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-muted-foreground">{hint}</p>
                  <Button variant="outline" size="sm" onClick={() => copyText(text, "Copied with your token")}>
                    <Copy /> Copy
                  </Button>
                </div>
                <pre className="bg-muted/50 overflow-x-auto rounded-md border p-3 font-mono text-xs">
                  {text.replaceAll(token, HIDDEN_TOKEN)}
                </pre>
              </TabsContent>
            );
          })}
        </Tabs>
      )}
    </section>
  );
}

export default DeveyeMcpCard;
