import { AI_TOOL_NAMES, type TAiToolId, type TInstructionsStatus, type TToolInstructions } from "@deveye/shared";
import SectionError from "@/components/states/section-error";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/components/ui/toast";
import { useCopyInstructions, useGetGlobalInstructions, useOpenInstructions } from "@/services/ai/ai-memory";
import { describeApiError } from "@/services/api/axios";
import AiToolIcon from "../tools/ai-tool-icon";

const STATUS_TEXT: Record<TInstructionsStatus, string> = {
  source: "Your rules. The other tools can copy them.",
  own: "Has rules of its own.",
  copy: "Copy of Claude Code's rules, up to date.",
  "outdated-copy": "Copy of Claude Code's rules, out of date.",
  "claude-fallback": "Reads Claude Code's rules, since it has no file of its own.",
  missing: "No global rules: it doesn't get yours.",
};

const HAS_FILE = new Set<TInstructionsStatus>(["source", "own", "copy", "outdated-copy"]);

const COPY_LABEL: Partial<Record<TInstructionsStatus, string>> = {
  missing: "Copy Claude Code's rules",
  "outdated-copy": "Update copy",
};

function GlobalInstructionsSection() {
  const instructionsQuery = useGetGlobalInstructions();

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Global rules</h2>
        <p className="text-muted-foreground text-sm">
          Instructions each tool reads in every project. Copies are marked, so DevEye never replaces a file you wrote.
        </p>
      </div>

      {instructionsQuery.isPending ? (
        <Skeleton className="h-40 rounded-xl" />
      ) : instructionsQuery.isError ? (
        <SectionError
          error={instructionsQuery.error}
          fallback="Couldn't read your global rules"
          onRetry={() => instructionsQuery.refetch()}
        />
      ) : (
        <ul className="divide-y rounded-xl border">
          {instructionsQuery.data.tools.map((item) => (
            <InstructionsRow key={item.tool} item={item} canCopy={instructionsQuery.data.hasClaudeRules} />
          ))}
        </ul>
      )}
    </section>
  );
}

function InstructionsRow({ item, canCopy }: { item: TToolInstructions; canCopy: boolean }) {
  const copyMutation = useCopyInstructions();
  const copyLabel = COPY_LABEL[item.status];

  const copy = (tool: TAiToolId) =>
    copyMutation.mutate(tool, {
      onSuccess: () => toast.add({ title: `${AI_TOOL_NAMES[tool]} now has your rules`, type: "success" }),
      onError: (error) =>
        toast.add({
          title: "Couldn't copy your rules",
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 p-4">
      <div className="flex min-w-0 items-start gap-3">
        <AiToolIcon tool={item.tool} className="mt-0.5" />
        <div className="min-w-0 space-y-0.5">
          <p className="font-medium">{AI_TOOL_NAMES[item.tool]}</p>
          <p className="text-muted-foreground text-sm">{STATUS_TEXT[item.status]}</p>
          {HAS_FILE.has(item.status) ? (
            <RulesFileButton item={item} />
          ) : (
            <p className="text-muted-foreground truncate font-mono text-xs" title={item.path}>
              {item.path}
            </p>
          )}
        </div>
      </div>
      {copyLabel && (
        <Button
          variant="outline"
          size="sm"
          disabled={copyMutation.isPending}
          disabledReason={!canCopy && "Claude Code has no global rules to copy yet"}
          onClick={() => copy(item.tool)}
        >
          {copyMutation.isPending ? "Copying…" : copyLabel}
        </Button>
      )}
    </li>
  );
}

function RulesFileButton({ item }: { item: TToolInstructions }) {
  const openMutation = useOpenInstructions();

  const open = () =>
    openMutation.mutate(item.tool, {
      onError: (error) =>
        toast.add({
          title: "Couldn't open this file",
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  return (
    <button
      type="button"
      title={`Open ${item.path} in your editor`}
      onClick={open}
      disabled={openMutation.isPending}
      className="text-muted-foreground hover:text-foreground block max-w-full cursor-pointer truncate font-mono text-xs underline-offset-4 hover:underline disabled:cursor-wait"
    >
      {item.path}
    </button>
  );
}

export default GlobalInstructionsSection;
