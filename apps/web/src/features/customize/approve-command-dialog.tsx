import { Loader2, Play } from "lucide-react";
import type { TUiCommand } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type Props = {
  command: TUiCommand;
  unapproved: TUiCommand[];
  isOpen: boolean;
  isStarting: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onApprove: (approved: TUiCommand[]) => void;
};

function ApproveCommandDialog({ command, unapproved, isOpen, isStarting, onOpenChange, onApprove }: Props) {
  const hasOthers = unapproved.length > 1;
  const clicked = unapproved.filter(({ id }) => id === command.id);
  const others = unapproved.filter(({ id }) => id !== command.id);

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {hasOthers ? `Allow your ${unapproved.length} new buttons?` : `Allow “${command.label}” to run?`}
          </DialogTitle>
          <DialogDescription>
            {hasOthers ? "These commands come" : "This command comes"} from ui.json. DevEye asks again only if a
            button's name, command or folder changes.
          </DialogDescription>
        </DialogHeader>
        <ul className="max-h-80 space-y-3 overflow-y-auto">
          {[...clicked, ...others].map(({ id, label, run, folder }) => (
            <li key={id} className="space-y-1">
              <p className="text-sm wrap-anywhere">
                <span className="font-medium">{label}</span>{" "}
                <span className="text-muted-foreground">in {folder ?? "the open project"}</span>
              </p>
              <code className="bg-muted/50 block rounded-md p-3 text-sm wrap-anywhere whitespace-pre-wrap">{run}</code>
            </li>
          ))}
        </ul>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          {hasOthers && (
            <Button variant="outline" disabled={isStarting} onClick={() => onApprove(clicked)}>
              Only {command.label}
            </Button>
          )}
          <Button disabled={isStarting} onClick={() => onApprove(unapproved)}>
            {isStarting ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
            {hasOthers ? "Allow all and run" : "Allow and run"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default ApproveCommandDialog;
