import { cn } from "cn";
import { useRef, useState } from "react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogTitle } from "@/components/ui/dialog";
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

  return (
    <>
      <div className="flex min-h-7 items-center justify-between gap-4">
        <p className="text-muted-foreground text-xs">
          Welcome to DCC · {index + 1} of {TOUR_STEPS.length}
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
        <div aria-hidden className="bg-muted/50 flex flex-col justify-center gap-2 rounded-xl p-4 sm:h-40">
          {preview}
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
          <Button onClick={() => (isLast ? onClose() : setIndex(index + 1))}>{isLast ? "Finish" : "Next"}</Button>
        </div>
      </DialogFooter>
    </>
  );
}

export default WelcomeDialog;
