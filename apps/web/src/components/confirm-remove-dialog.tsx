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
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  body: React.ReactNode;
  confirmLabel?: string;
  keepLabel?: string;
  pending?: boolean;
  disabled?: boolean;
  onConfirm: () => void;
};

function ConfirmRemoveDialog(props: Props) {
  const confirmLabel = props.confirmLabel ?? "Remove";
  const keepLabel = props.keepLabel ?? "Keep it";
  const pending = props.pending ?? false;

  return (
    <Dialog open={props.open} onOpenChange={props.onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-heading text-foreground text-lg font-bold tracking-[-0.01em]">
            {props.title}
          </DialogTitle>
          <DialogDescription className="text-muted-foreground text-sm leading-relaxed">{props.body}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => props.onOpenChange(false)}>
            {keepLabel}
          </Button>
          <Button type="button" variant="destructive" disabled={pending || props.disabled} onClick={props.onConfirm}>
            {pending ? "Removing…" : confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default ConfirmRemoveDialog;
