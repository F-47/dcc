import type { TAiToolId, TSubagentModelOption } from "@deveye/shared";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { useGetSubagentModels } from "@/services/ai/ai";

type Props = {
  tool: TAiToolId;
  value: string | null;
  onChange: (model: string | null) => void;
  error?: { message?: string };
};

function SubagentModelField({ tool, value, onChange, error }: Props) {
  const { data: options, isError, isPending: isLoading } = useGetSubagentModels(tool);
  const selected = options?.find((option) => option.value === value) ?? null;

  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor="subagent-model">Model</FieldLabel>
      <Combobox
        items={options ?? []}
        value={selected}
        onValueChange={(option: TSubagentModelOption | null) => onChange(option?.value ?? null)}
        itemToStringLabel={(option: TSubagentModelOption) => option.label}
        isItemEqualToValue={(option: TSubagentModelOption, other: TSubagentModelOption) => option.value === other.value}
        disabled={isLoading}
      >
        <ComboboxInput
          id="subagent-model"
          className="w-full"
          placeholder={isLoading ? "Loading models…" : "Same as the main agent"}
          showClear={selected !== null}
          disabled={isLoading}
          aria-invalid={Boolean(error)}
        />
        <ComboboxContent>
          <ComboboxEmpty>No model matches.</ComboboxEmpty>
          <ComboboxList>
            {(option: TSubagentModelOption) => (
              <ComboboxItem key={option.value} value={option}>
                {option.label}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
      <FieldDescription>
        {isError ? "Couldn't load the models. " : ""}Leave it empty to use whatever the main conversation runs on.
      </FieldDescription>
      {error && <FieldError errors={[error]} />}
    </Field>
  );
}

export default SubagentModelField;
