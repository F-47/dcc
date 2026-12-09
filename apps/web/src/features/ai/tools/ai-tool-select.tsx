import { AI_TOOL_NAMES, type TAiToolId } from "@dcc/shared";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import AiToolIcon from "./ai-tool-icon";

type Props = {
  id: string;
  tools: readonly TAiToolId[];
  value: TAiToolId | null;
  onChange: (tool: TAiToolId | null) => void;
  invalid?: boolean;
};

function AiToolSelect({ id, tools, value, onChange, invalid }: Props) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger id={id} className="w-full" aria-invalid={invalid}>
        <SelectValue>
          {(chosen: TAiToolId | null) =>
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
