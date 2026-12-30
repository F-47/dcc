import type { TAiToolId } from "@deveye/shared";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useGetSubagentModels } from "@/services/ai/ai";
import { effortsFor } from "./subagent-efforts";

const AUTOMATIC = "automatic";

type Props = {
  id: string;
  tool: TAiToolId;
  model: string | null;
  value: string | null;
  onChange: (effort: string | null) => void;
  disabled?: boolean;
  error?: { message?: string };
};

function SubagentEffortField({ id, tool, model, value, onChange, disabled, error }: Props) {
  const { data: models } = useGetSubagentModels(tool);

  if (tool === "antigravity") return null;

  const available = effortsFor(tool, models, model);
  const efforts = value && !available.includes(value) ? [value, ...available] : available;
  const needsModel = tool === "opencode" && !model;

  return (
    <Field data-invalid={Boolean(error)}>
      <FieldLabel htmlFor={id}>Effort</FieldLabel>
      <Select
        value={value ?? AUTOMATIC}
        onValueChange={(next) => onChange(next === AUTOMATIC ? null : next)}
        disabled={disabled || efforts.length === 0}
      >
        <SelectTrigger id={id} className="w-full" aria-invalid={Boolean(error)}>
          <SelectValue>{(chosen: string) => (chosen === AUTOMATIC ? "Automatic" : chosen)}</SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={AUTOMATIC}>Automatic</SelectItem>
          {efforts.map((effort) => (
            <SelectItem key={effort} value={effort}>
              {effort}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <FieldDescription>
        {needsModel
          ? "OpenCode sets the effort together with a model, so this needs a model first."
          : models && efforts.length === 0
            ? "No effort levels are listed for this model."
            : "Higher effort thinks longer and uses more tokens."}
      </FieldDescription>
      {error && <FieldError errors={[error]} />}
    </Field>
  );
}

export default SubagentEffortField;
