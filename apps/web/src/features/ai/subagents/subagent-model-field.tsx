import type { TSubagentModelOption } from "@dcc/shared";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";

type Props = {
  options: TSubagentModelOption[] | undefined;
  isError: boolean;
  value: string | null;
  onChange: (model: string | null) => void;
};

function SubagentModelField({ options, isError, value, onChange }: Props) {
  const isLoading = !options && !isError;
  const selected = options?.find((option) => option.value === value) ?? null;

  return (
    <Field>
      <FieldLabel htmlFor="agent-model">Model</FieldLabel>
      <Combobox
        items={options ?? []}
        value={selected}
        onValueChange={(option: TSubagentModelOption | null) => onChange(option?.value ?? null)}
        itemToStringLabel={(option: TSubagentModelOption) => option.label}
        isItemEqualToValue={(option: TSubagentModelOption, other: TSubagentModelOption) => option.value === other.value}
        disabled={isLoading}
      >
        <ComboboxInput
          id="agent-model"
          className="w-full"
          placeholder={isLoading ? "Loading models…" : "Same as the main agent"}
          showClear={selected !== null}
          disabled={isLoading}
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
    </Field>
  );
}

export default SubagentModelField;
