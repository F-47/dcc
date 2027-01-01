import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { updateProjectAppPayloadSchema, type TUpdateProjectAppPayload } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

type Props = {
  path: string;
  label: string;
  isBusy: boolean;
  onSave: (payload: TUpdateProjectAppPayload) => void;
  onClose: () => void;
};

function RenameAppDialog({ path, label, isBusy, onSave, onClose }: Props) {
  const form = useForm<TUpdateProjectAppPayload>({
    resolver: zodResolver(updateProjectAppPayloadSchema),
    defaultValues: { path, label },
  });

  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Rename app</DialogTitle>
          <DialogDescription className="font-mono text-xs break-all">{path}</DialogDescription>
        </DialogHeader>

        <form className="space-y-4" noValidate onSubmit={form.handleSubmit(onSave)}>
          <Controller
            name="label"
            control={form.control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="app-label">Name in DevEye</FieldLabel>
                <Input {...field} id="app-label" aria-invalid={fieldState.invalid} autoFocus />
                <FieldDescription>
                  The folder keeps its name. Leave this empty to use the detected name.
                </FieldDescription>
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            )}
          />

          <DialogFooter>
            <Button type="submit" disabled={isBusy}>
              Save name
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export default RenameAppDialog;
