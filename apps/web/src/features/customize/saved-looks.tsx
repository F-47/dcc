import { zodResolver } from "@hookform/resolvers/zod";
import { cn } from "cn";
import { Trash2 } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { PREVIOUS_LOOK, saveLookSchema } from "@deveye/shared";
import ConfirmRemoveDialog from "@/components/confirm-remove-dialog";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { useUiConfig } from "@/hooks/use-ui-config";
import { describeApiError } from "@/services/api/axios";
import { useApplyLook, useRemoveLook, useSaveLook } from "@/services/ui-config";

const showError = (title: string) => (error: Error) =>
  toast.add({ title, description: describeApiError(error, "Something went wrong"), type: "error" });

function SavedLooks() {
  const { config, css, looks } = useUiConfig();
  const applyMutation = useApplyLook();
  const removeMutation = useRemoveLook();
  const [removing, setRemoving] = useState<string | null>(null);

  const isDefault = !css && Object.keys(config).every((key) => ["$schema", "commands", "shortcuts"].includes(key));
  const isUnsaved = !isDefault && !looks.some(({ isActive }) => isActive);
  const apply = (name: string | null) => applyMutation.mutate(name, { onError: showError("Couldn't switch the look") });

  return (
    <section className="bg-card space-y-3 rounded-xl border p-5">
      <div className="space-y-1">
        <h3 className="font-semibold">Saved looks</h3>
        <p className="text-muted-foreground text-sm">
          Switch between looks with one click. Your command buttons and shortcuts stay the same. If a look goes wrong,
          press Ctrl+Alt+Shift+R to get DevEye's own back.
          {isUnsaved && ` The look you have now isn't saved. If you switch, DevEye keeps it as “${PREVIOUS_LOOK}”.`}
        </p>
      </div>

      <ul className="flex flex-wrap gap-2">
        <li>
          <LookButton
            name="DevEye default"
            color={null}
            isActive={isDefault}
            disabled={applyMutation.isPending}
            onClick={() => apply(null)}
          />
        </li>
        {looks.map(({ name, color, isActive }) => (
          <li key={name} className="flex items-center">
            <LookButton
              name={name}
              color={color}
              isActive={isActive}
              disabled={applyMutation.isPending}
              onClick={() => apply(name)}
            />
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-muted-foreground"
              aria-label={`Delete ${name}`}
              onClick={() => setRemoving(name)}
            >
              <Trash2 />
            </Button>
          </li>
        ))}
      </ul>

      {isUnsaved && <SaveLookForm />}

      <ConfirmRemoveDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={`Delete ${removing}?`}
        body="DevEye keeps looking the way it does now. Only the saved look is deleted."
        confirmLabel="Delete"
        pending={removeMutation.isPending}
        onConfirm={() =>
          removing &&
          removeMutation.mutate(removing, {
            onSettled: () => setRemoving(null),
            onError: showError("Couldn't delete the look"),
          })
        }
      />
    </section>
  );
}

type LookButtonProps = {
  name: string;
  color: string | null;
  isActive: boolean;
  disabled: boolean;
  onClick: () => void;
};

function LookButton({ name, color, isActive, disabled, onClick }: LookButtonProps) {
  return (
    <Button
      variant="outline"
      size="sm"
      aria-pressed={isActive}
      className={cn(isActive && "border-primary")}
      disabled={disabled}
      onClick={onClick}
    >
      {color && <span aria-hidden className="size-3 rounded-full" style={{ backgroundColor: color }} />}
      {name}
    </Button>
  );
}

function SaveLookForm() {
  const saveMutation = useSaveLook();
  const form = useForm({ resolver: zodResolver(saveLookSchema), defaultValues: { name: "" } });

  const onSubmit = form.handleSubmit(({ name }) =>
    saveMutation.mutate(name, {
      onError: (error) => form.setError("name", { message: describeApiError(error, "Couldn't save the look") }),
    }),
  );

  return (
    <form noValidate onSubmit={onSubmit}>
      <Controller
        name="name"
        control={form.control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="look-name">Save the look you have now</FieldLabel>
            <div className="flex gap-2">
              <Input
                {...field}
                id="look-name"
                className="max-w-60"
                placeholder="Focus"
                autoComplete="off"
                aria-invalid={fieldState.invalid}
              />
              <Button type="submit" variant="outline" disabled={saveMutation.isPending}>
                {saveMutation.isPending ? "Saving..." : "Save look"}
              </Button>
            </div>
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />
    </form>
  );
}

export default SavedLooks;
