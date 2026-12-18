import { Plus } from "lucide-react";
import { Combobox, ComboboxContent, ComboboxInput, ComboboxItem, ComboboxList } from "@/components/ui/combobox";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { useGetProjectGroups } from "@/services/projects/projects";

type Props = {
  value: string;
  onChange: (group: string) => void;
  error?: { message?: string };
};

function ProjectGroupField({ value, onChange, error }: Props) {
  const { data: groups = [] } = useGetProjectGroups();
  const names = groups.map(({ name }) => name);
  const typed = value.trim();
  const isNew = typed !== "" && !names.includes(typed);
  const items = isNew ? [...names, typed] : names;

  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor="group">Group</FieldLabel>
      <Combobox
        items={items}
        value={typed || null}
        onValueChange={(group: string | null) => onChange(group ?? "")}
        inputValue={value}
        onInputValueChange={onChange}
      >
        <ComboboxInput
          id="group"
          className="w-full"
          placeholder="Work, Personal, Learning…"
          showClear={typed !== ""}
          aria-invalid={Boolean(error)}
        />
        <ComboboxContent>
          <ComboboxList>
            {(group: string) => (
              <ComboboxItem key={group} value={group}>
                {isNew && group === typed ? (
                  <>
                    <Plus className="size-4" />
                    Create “{group}”
                  </>
                ) : (
                  group
                )}
              </ComboboxItem>
            )}
          </ComboboxList>
        </ComboboxContent>
      </Combobox>
      <FieldDescription>Optional. Search your groups or type a new one.</FieldDescription>
      {error && <FieldError errors={[error]} />}
    </Field>
  );
}

export default ProjectGroupField;
