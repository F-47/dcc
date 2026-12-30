import { AI_TOOL_NAMES, type TAiToolId } from "@deveye/shared";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import AiToolIcon from "./ai-tool-icon";

type Props<T extends TAiToolId> = {
  id: string;
  tools: readonly T[];
  value: T | null;
  onChange: (tool: T | null) => void;
  invalid?: boolean;
  label?: string;
  disabled?: boolean;
};

function AiToolSelect<T extends TAiToolId>({ id, tools, value, onChange, invalid, label, disabled }: Props<T>) {
  return (
    <Select value={value} onValueChange={onChange} disabled={disabled}>
      <SelectTrigger id={id} className="w-full" aria-label={label} aria-invalid={invalid}>
        <SelectValue>
          {(chosen: T | null) =>
            chosen ? (
              <span className="flex items-center gap-2">
                <AiToolIcon tool={chosen} />
                {AI_TOOL_NAMES[chosen]}
              </span>
            ) : (
              <span className="text-muted-foreground">Pick a tool</span>
            )
          }
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        {tools.map((tool) => (
          <SelectItem key={tool} value={tool}>
            <AiToolIcon tool={tool} />
            {AI_TOOL_NAMES[tool]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export default AiToolSelect;
