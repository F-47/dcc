import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { aliasSchema, type TAlias } from "@dcc/shared";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { useSaveAlias } from "@/services/aliases";
import { describeApiError } from "@/services/api/axios";

type Props = {
  alias: TAlias | null;
  onClose: () => void;
};

function AliasForm({ alias, onClose }: Props) {
  const saveMutation = useSaveAlias();
  const form = useForm<TAlias>({
    resolver: zodResolver(aliasSchema),
    defaultValues: { name: alias?.name ?? "", command: alias?.command ?? "" },
  });

  const onSubmit = (data: TAlias) =>
    saveMutation.mutate(
      { currentName: alias?.name ?? null, alias: data },
      {
        onSuccess: () => {
          toast.add({
            title: alias ? "Alias updated" : "Alias added",
            description: `Open a new terminal to use ${data.name}.`,
            type: "success",
          });
          onClose();
        },
        onError: (error) =>
          toast.add({
            title: "Couldn't save the alias",
            description: describeApiError(error, "Something went wrong"),
            type: "error",
          }),
      },
    );

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)} className="grid gap-4">
      <FieldGroup className="gap-4">
        <Controller
          name="name"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="alias-name">Name</FieldLabel>
              <Input
                {...field}
                id="alias-name"
                placeholder="gs"
                autoCapitalize="none"
                autoComplete="off"
                spellCheck={false}
                className="font-mono"
                aria-invalid={fieldState.invalid}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
        <Controller
          name="command"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="alias-command">Command</FieldLabel>
              <Input
                {...field}
                id="alias-command"
                placeholder="git status -sb"
                autoCapitalize="none"
                autoComplete="off"
                spellCheck={false}
                className="font-mono"
                aria-invalid={fieldState.invalid}
                aria-describedby="alias-command-description"
              />
              <FieldDescription id="alias-command-description" className="text-xs">
                Anything you type after the alias is added to the end. Every shell gets the same text, so use a command
                that works in all of yours.
              </FieldDescription>
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
      </FieldGroup>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" disabled={saveMutation.isPending} onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={saveMutation.isPending}>
          {saveMutation.isPending && <Loader2 className="size-4 animate-spin" />}
          {saveMutation.isPending ? "Saving..." : alias ? "Save changes" : "Add alias"}
        </Button>
      </div>
    </form>
  );
}

export default AliasForm;
