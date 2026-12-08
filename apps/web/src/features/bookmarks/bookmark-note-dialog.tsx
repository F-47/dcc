import { Trash2 } from "lucide-react";
import { useState } from "react";
import { BOOKMARK_NOTE_MAX } from "@dcc/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import type { TLineRange } from "@/utils/code-url";
import { describeLines } from "./bookmark-url";

type Props = {
  title: string;
  path: string;
  range: TLineRange | null;
  initialNote?: string | null;
  saveLabel: string;
  isBusy: boolean;
  onSave: (note: string) => void;
  onRemove?: () => void;
  onOpenChange: (open: boolean) => void;
};

function BookmarkNoteDialog({
  title,
  path,
  range,
  initialNote,
  saveLabel,
  isBusy,
  onSave,
  onRemove,
  onOpenChange,
}: Props) {
  const [note, setNote] = useState(initialNote ?? "");
  const lines = describeLines(range);

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription className="font-mono text-xs break-all">
            {path}
            {lines && ` · ${lines}`}
          </DialogDescription>
        </DialogHeader>

        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault();
            onSave(note.trim());
          }}
        >
          <Textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            maxLength={BOOKMARK_NOTE_MAX}
            placeholder="Optional note, e.g. “auth flow starts here”"
            aria-label="Note"
            autoFocus
          />

          <DialogFooter className={onRemove ? "sm:justify-between" : undefined}>
            {onRemove && (
              <Button type="button" variant="ghost" className="text-destructive" onClick={onRemove} disabled={isBusy}>
                <Trash2 />
                Remove
              </Button>
            )}
            <Button type="submit" disabled={isBusy}>
              {saveLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default BookmarkNoteDialog;
