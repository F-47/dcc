import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type Props = {
  label: string;
  names: string[];
  isPending: boolean;
  value: string;
  onChange: (name: string) => void;
  invalid?: boolean;
};

function SubagentSelect({ label, names, isPending, value, onChange, invalid }: Props) {
  return (
    <Select value={value || null} onValueChange={(name) => onChange(name ?? "")}>
      <SelectTrigger aria-label={label} className="flex-1" aria-invalid={invalid}>
        <SelectValue placeholder={isPending ? "Loading subagents…" : "Pick a subagent"} />
      </SelectTrigger>
      <SelectContent>
        {names.map((name) => (
          <SelectItem key={name} value={name}>
            {name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export default SubagentSelect;
