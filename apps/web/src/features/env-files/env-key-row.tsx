import { cn } from "cn";
import { Eye, EyeOff, Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { describeApiError } from "@/services/api/axios";
import { useGetEnvValue } from "@/services/projects/env-files";
import { STATE_TONES } from "@/utils/tone";
import EnvValueForm from "./env-value-form";

export type TEnvKeyStatus = "set" | "empty" | "missing";

type Props = {
  projectId: string;
  path: string;
  name: string;
  status: TEnvKeyStatus;
};

function EnvKeyRow({ projectId, path, name, status }: Props) {
  const [isRevealed, setIsRevealed] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const valueQuery = useGetEnvValue(projectId, path, name, status === "set" && (isRevealed || isEditing));
  const isValueReady = status !== "set" || valueQuery.isSuccess;

  return (
    <tr className="hover:bg-accent/40 transition-colors">
      <td className="py-2.5 pr-4 pl-5 align-middle">
        <div className="flex min-w-0 items-center gap-2">
          <span className="truncate font-mono text-sm" title={name}>
            {name}
          </span>
          {status === "missing" && (
            <Badge variant="outline" className={STATE_TONES.warning}>
              Missing
            </Badge>
          )}
          {status === "empty" && (
            <Badge variant="outline" className={STATE_TONES.neutral}>
              Empty
            </Badge>
          )}
        </div>
      </td>

      <td className="py-2.5 pr-4 align-middle">
        {isEditing && isValueReady ? (
          <EnvValueForm
            projectId={projectId}
            path={path}
            envKey={name}
            value={valueQuery.data ?? ""}
            onDone={() => setIsEditing(false)}
          />
        ) : (
          <ValueText status={status} isShown={isRevealed || isEditing} valueQuery={valueQuery} />
        )}
      </td>

      <td className="py-2.5 pr-5 text-right align-middle">
        {!isEditing && (
          <div className="flex justify-end gap-1">
            {status === "set" && (
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-muted-foreground hover:text-primary"
                aria-label={isRevealed ? `Hide ${name}` : `Show ${name}`}
                onClick={() => setIsRevealed((revealed) => !revealed)}
              >
                {isRevealed ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </Button>
            )}
            {status === "missing" ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsEditing(true)}
                aria-label={`Add value for ${name}`}
              >
                <Plus />
                Add value
              </Button>
            ) : (
              <Button
                variant="ghost"
                size="icon-sm"
                className="text-muted-foreground hover:text-primary"
                aria-label={`Edit ${name}`}
                onClick={() => setIsEditing(true)}
              >
                <Pencil className="size-4" />
              </Button>
            )}
          </div>
        )}
      </td>
    </tr>
  );
}

type TValueTextProps = {
  status: TEnvKeyStatus;
  isShown: boolean;
  valueQuery: ReturnType<typeof useGetEnvValue>;
};

function ValueText({ status, isShown, valueQuery }: TValueTextProps) {
  if (status === "missing") return <MutedValue text="Not in this file" />;
  if (status === "empty") return <MutedValue text="No value" />;
  if (!isShown) return <MutedValue text="••••••••" className="tracking-widest" />;
  if (valueQuery.isError) {
    return (
      <span className="text-destructive block truncate text-sm">
        {describeApiError(valueQuery.error, "Couldn't read the value")}
      </span>
    );
  }
  if (!valueQuery.isSuccess) return <MutedValue text="Loading..." />;

  return (
    <span className="block truncate font-mono text-sm select-all" title={valueQuery.data}>
      {valueQuery.data}
    </span>
  );
}

function MutedValue({ text, className }: { text: string; className?: string }) {
  return <span className={cn("text-muted-foreground block truncate font-mono text-sm", className)}>{text}</span>;
}

export default EnvKeyRow;
