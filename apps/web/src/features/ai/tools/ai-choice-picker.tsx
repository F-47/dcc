import { cn } from "cn";
import type { TAiChoice, TAiToolId, TSubagentModelOption } from "@deveye/shared";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { useGetAiModels } from "@/services/ai/ai-defaults";
import AiToolSelect from "./ai-tool-select";

type Props = {
  id: string;
  tools: readonly TAiToolId[];
  value: TAiChoice;
  onChange: (choice: TAiChoice) => void;
  disabled?: boolean;
  className?: string;
};

function AiChoicePicker({ id, tools, value, onChange, disabled, className }: Props) {
  const { data: options = [], isPending } = useGetAiModels(value.tool);
  const selected: TSubagentModelOption | null =
    options.find((option) => option.value === value.model) ??
    (value.model ? { value: value.model, label: value.model } : null);

  return (
    <div className={cn("grid w-104 max-w-full grid-cols-2 gap-2", className)}>
      <AiToolSelect
        id={id}
        label="AI tool"
        tools={tools}
        value={value.tool}
        onChange={(tool) => tool && tool !== value.tool && onChange({ tool, model: null })}
        disabled={disabled}
      />
      <Combobox
        key={value.tool}
        items={options}
        value={selected}
        onValueChange={(option: TSubagentModelOption | null) =>
          onChange({ tool: value.tool, model: option?.value ?? null })
        }
        itemToStringLabel={(option: TSubagentModelOption) => option.label}
        isItemEqualToValue={(option: TSubagentModelOption, other: TSubagentModelOption) => option.value === other.value}
        disabled={disabled}
      >
        <ComboboxInput
          className="w-full"
          aria-label="Model"
          placeholder="Tool's own model"
          showClear={selected !== null}
          disabled={disabled}
        />
        <ComboboxContent>
          <ComboboxEmpty>{isPending ? "Loading models…" : "No model matches."}</ComboboxEmpty>
          <ComboboxList>
            {(option: TSubagentModelOption) => (
              <ComboboxItem key={option.value} value={option}>
                {option.label}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
    </div>
  );
}

export default AiChoicePicker;
