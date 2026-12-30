import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Loader2, X } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { setEnvValuePayloadSchema } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
import { useSetEnvValue } from "@/services/projects/env-files";

const envValueFormSchema = setEnvValuePayloadSchema.pick({ value: true });

type TEnvValueFormValues = z.infer<typeof envValueFormSchema>;

type Props = {
  projectId: string;
  path: string;
  envKey: string;
  value: string;
  onDone: () => void;
};

function EnvValueForm({ projectId, path, envKey, value, onDone }: Props) {
  const setEnvValueMutation = useSetEnvValue(projectId);
  const form = useForm<TEnvValueFormValues>({
    resolver: zodResolver(envValueFormSchema),
    defaultValues: { value },
  });
  const inputId = `env-value-${path}-${envKey}`;

  const onSubmit = ({ value: newValue }: TEnvValueFormValues) =>
    setEnvValueMutation.mutate(
      { path, key: envKey, value: newValue },
      {
        onSuccess: () => {
          toast.add({ title: "Value saved", description: `${envKey} was saved in ${path}.`, type: "success" });
          onDone();
        },
        onError: (error) =>
          toast.add({
            title: "Couldn't save the value",
            description: describeApiError(error, "Something went wrong"),
            type: "error",
          }),
      },
    );

  return (
    <form noValidate onSubmit={form.handleSubmit(onSubmit)}>
      <Controller
        name="value"
        control={form.control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid} className="gap-1">
            <FieldLabel htmlFor={inputId} className="sr-only">
              Value of {envKey}
            </FieldLabel>
            <div className="flex items-center gap-1.5">
              <Textarea
                {...field}
                id={inputId}
                autoFocus
                spellCheck={false}
                autoComplete="off"
                placeholder="Value"
                rows={1}
                className="max-h-60 min-h-8 py-1 font-mono text-sm break-all"
                aria-invalid={fieldState.invalid}
                onKeyDown={(event) => {
                  if (event.key === "Escape") onDone();
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    form.handleSubmit(onSubmit)();
                  }
                }}
              />
              <Button
                type="submit"
                size="icon-sm"
                aria-label={`Save ${envKey}`}
                disabled={setEnvValueMutation.isPending}
              >
                {setEnvValueMutation.isPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Check className="size-4" />
                )}
              </Button>
              <Button type="button" variant="ghost" size="icon-sm" aria-label="Cancel" onClick={onDone}>
                <X className="size-4" />
              </Button>
            </div>
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />
    </form>
  );
}

export default EnvValueForm;
