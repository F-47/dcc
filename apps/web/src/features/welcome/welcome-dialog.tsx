import { cn } from "cn";
import { useRef, useState } from "react";
import { Link } from "react-router";
import type { TAiChoice } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/components/ui/toast";
import { useAiChoice } from "@/hooks/use-ai-choice";
import { useGetAiDefaults, useSetAiDefault } from "@/services/ai/ai-defaults";
import { describeApiError } from "@/services/api/axios";
import ToolChoice from "./tool-choice";
import { TOUR_STEPS } from "./tour-steps";

type Props = {
  isOpen: boolean;
  onClose: () => void;
  onLeave: () => void;
};

function WelcomeDialog({ isOpen, onClose, onLeave }: Props) {
  const contentRef = useRef<HTMLDivElement>(null);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()} disablePointerDismissal>
      <DialogContent
        ref={contentRef}
        className="sm:max-w-lg"
        showCloseButton={false}
        initialFocus={contentRef}
        finalFocus={false}
      >
        <Tour onClose={onClose} onLeave={onLeave} />
      </DialogContent>
    </Dialog>
  );
}

function Tour({ onClose, onLeave }: Omit<Props, "isOpen">) {
  const [index, setIndex] = useState(0);
  const { title, description, icon: Icon, preview, tips } = TOUR_STEPS[index];
  const isLast = index === TOUR_STEPS.length - 1;
  const [picked, setPicked] = useState<TAiChoice | null>(null);
  const { choice: current } = useAiChoice("general");
  const { data: defaults } = useGetAiDefaults();
  const setMutation = useSetAiDefault();
  const choice = picked ?? current;

  const goNext = () => {
    if (preview === "tool-choice" && choice && (picked || defaults?.general === null)) {
      setMutation.mutate(
        { task: "general", choice },
        {
          onError: (error) =>
            toast.add({
              title: "Couldn't save your AI tool",
              description: describeApiError(error, "Choose it again in Settings."),
              type: "error",
            }),
        },
      );
    }
    setIndex(index + 1);
  };

  return (
    <>
      <div className="flex min-h-7 items-center justify-between gap-4">
        <p className="text-muted-foreground text-xs">
          Welcome to DevEye · {index + 1} of {TOUR_STEPS.length}
        </p>
        {!isLast && (
          <Button variant="ghost" size="sm" className="text-muted-foreground" onClick={onClose}>
            Skip tour
          </Button>
        )}
      </div>

      <div aria-live="polite" className="space-y-4 sm:min-h-96">
        <div className="space-y-2">
          <DialogTitle className="flex items-center gap-2">
            <Icon className="text-primary size-5 shrink-0" aria-hidden />
            {title}
          </DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </div>
        <div
          aria-hidden={preview !== "tool-choice"}
          className="bg-muted/50 flex flex-col justify-center gap-2 rounded-xl p-4 sm:h-40"
        >
          {preview === "tool-choice" ? <ToolChoice value={choice} onChange={setPicked} /> : preview}
        </div>
        <ul className="marker:text-primary list-disc space-y-2 pl-5">
          {tips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </div>

      <DialogFooter className="flex-row items-center justify-between sm:justify-between">
        <div aria-hidden className="flex gap-1.5">
          {TOUR_STEPS.map((step, position) => (
            <span
              key={step.title}
              className={cn("size-2 rounded-full", position === index ? "bg-primary" : "bg-muted-foreground/30")}
            />
          ))}
        </div>
        <div className="flex gap-2">
          {index > 0 && (
            <Button variant="ghost" onClick={() => setIndex(index - 1)}>
              Back
            </Button>
          )}
          {isLast && (
            <Button variant="outline" nativeButton={false} render={<Link to="/settings#customize" onClick={onLeave} />}>
              Try it now
            </Button>
          )}
          <Button onClick={() => (isLast ? onClose() : goNext())}>{isLast ? "Finish" : "Next"}</Button>
        </div>
      </DialogFooter>
    </>
  );
}

export default WelcomeDialog;
