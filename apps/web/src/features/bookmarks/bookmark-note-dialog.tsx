import { zodResolver } from "@hookform/resolvers/zod";
import { Trash2 } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { BOOKMARK_NOTE_MAX, updateBookmarkPayloadSchema, type TUpdateBookmarkPayload } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError } from "@/components/ui/field";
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
  const form = useForm<TUpdateBookmarkPayload>({
    resolver: zodResolver(updateBookmarkPayloadSchema),
    defaultValues: { note: initialNote ?? "" },
  });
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

        <form className="space-y-4" noValidate onSubmit={form.handleSubmit(({ note }) => onSave(note?.trim() ?? ""))}>
          <Controller
            name="note"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <Textarea
                  {...field}
                  value={field.value ?? ""}
                  maxLength={BOOKMARK_NOTE_MAX}
                  placeholder="Optional note, e.g. “auth flow starts here”"
                  aria-label="Note"
                  aria-invalid={fieldState.invalid}
                  autoFocus
                />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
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
