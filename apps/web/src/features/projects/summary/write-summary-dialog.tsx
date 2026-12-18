import { Copy, Loader2 } from "lucide-react";
import { useRef, useState } from "react";
import { Link } from "react-router";
import {
  AI_TOOL_NAMES,
  SUMMARY_SECTIONS,
  toSummaryPrompt,
  type TAiChoice,
  type TSummarySection,
  type TWriteSummary,
} from "@dcc/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { copyText } from "@/utils/clipboard";

const SECTION_LABELS: Record<TSummarySection, { label: string; description: string }> = {
  startHere: { label: "Start here", description: "The files to read first, and why." },
  setup: { label: "Setup", description: "Tools, environment variables, ports and services." },
  architecture: { label: "Architecture", description: "A diagram of the main parts and how they connect." },
  dataModel: { label: "Data model", description: "A diagram of the database tables." },
  flows: { label: "Key flows", description: "Step by step diagrams, such as signing in." },
  security: { label: "Security", description: "Access, protections and known limitations." },
};

type Props = {
  choice: TAiChoice;
  hasSummary: boolean;
  isPending: boolean;
  onWrite: (request: TWriteSummary) => void;
  onClose: () => void;
};

function WriteSummaryDialog({ choice, hasSummary, isPending, onWrite, onClose }: Props) {
  const [sections, setSections] = useState<TSummarySection[]>(SUMMARY_SECTIONS);
  const submitRef = useRef<HTMLButtonElement>(null);
  const prompt = toSummaryPrompt(sections);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl" initialFocus={submitRef}>
        <DialogHeader>
          <DialogTitle>Write the summary?</DialogTitle>
          <DialogDescription>
            DCC will use{" "}
            <span className="text-primary font-medium">
              {AI_TOOL_NAMES[choice.tool]}
              {choice.model && ` (${choice.model})`}
            </span>
            . To use another tool or model, change it on the <Link to="/ai?defaults=open">AI page</Link>.
          </DialogDescription>
        </DialogHeader>

        <fieldset className="min-w-0">
          <legend className="text-sm font-medium">What to include</legend>
          <p className="text-muted-foreground mt-1 mb-2 text-sm">
            The overview, stack and run commands are always written. Leave out what you don't need to use fewer tokens.
          </p>
          <div className="grid gap-1 rounded-lg border p-1 sm:grid-cols-2">
            {SUMMARY_SECTIONS.map((section) => (
              <label key={section} className="hover:bg-muted/50 flex items-start gap-2 rounded-md p-2 text-sm">
                <Input
                  type="checkbox"
                  className="mt-0.5 size-4 shrink-0"
                  checked={sections.includes(section)}
                  onChange={(event) =>
                    setSections(
                      event.target.checked ? [...sections, section] : sections.filter((other) => other !== section),
                    )
                  }
                />
                <span>
                  <span className="font-medium">{SECTION_LABELS[section].label}</span>
                  <span className="text-muted-foreground block text-xs">{SECTION_LABELS[section].description}</span>
                </span>
              </label>
            ))}
          </div>
          {hasSummary && (
            <p className="text-muted-foreground mt-2 text-xs">
              This replaces the current summary. Sections you leave out won't be in the new one.
            </p>
          )}
        </fieldset>

        <details className="min-w-0 rounded-lg border text-sm">
          <summary className="cursor-pointer px-3 py-2 font-medium">Show the prompt</summary>
          <div className="space-y-2 border-t p-3">
            <div className="flex items-start justify-between gap-3">
              <p className="text-muted-foreground text-xs">
                Read-only. It changes with the sections you pick. DCC also sends the format the answer must have and,
                for some tools, extra limits on what they may read.
              </p>
              <Button variant="outline" size="sm" onClick={() => copyText(prompt, "Prompt copied")}>
                <Copy />
                Copy
              </Button>
            </div>
            <pre
              tabIndex={0}
              aria-label="Prompt"
              className="bg-muted/50 max-h-64 overflow-y-auto rounded-md p-3 text-xs leading-5 wrap-break-word whitespace-pre-wrap"
            >
              {prompt}
            </pre>
          </div>
        </details>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button ref={submitRef} disabled={isPending} onClick={() => onWrite({ ...choice, sections })}>
            {isPending && <Loader2 className="size-4 animate-spin" />}
            Write summary
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default WriteSummaryDialog;
