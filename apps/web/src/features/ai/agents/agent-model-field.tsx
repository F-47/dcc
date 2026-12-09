import type { TAgentModelOption } from "@dcc/shared";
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
  options: TAgentModelOption[] | undefined;
  value: string | null;
  onChange: (model: string | null) => void;
};

function AgentModelField({ options, value, onChange }: Props) {
  const selected = options?.find((option) => option.value === value) ?? null;

  return (
    <Field>
      <FieldLabel htmlFor="agent-model">Model</FieldLabel>
      <Combobox
        items={options ?? []}
        value={selected}
        onValueChange={(option: TAgentModelOption | null) => onChange(option?.value ?? null)}
        itemToStringLabel={(option: TAgentModelOption) => option.label}
        isItemEqualToValue={(option: TAgentModelOption, other: TAgentModelOption) => option.value === other.value}
        disabled={!options}
      >
        <ComboboxInput
          id="agent-model"
          className="w-full"
          placeholder={options ? "Same as the main agent" : "Loading models…"}
          showClear={selected !== null}
          disabled={!options}
        />
        <ComboboxContent>
          <ComboboxEmpty>No model matches.</ComboboxEmpty>
          <ComboboxList>
            {(option: TAgentModelOption) => (
              <ComboboxItem key={option.value} value={option}>
                {option.label}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
      <FieldDescription>Leave it empty to use whatever the main conversation runs on.</FieldDescription>
    </Field>
  );
}

export default AgentModelField;
