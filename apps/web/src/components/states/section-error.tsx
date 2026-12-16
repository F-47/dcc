import { AlertCircle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { describeApiError } from "@/services/api/axios";

type Props = {
  error: unknown;
  fallback: string;
  onRetry: () => void;
};

function SectionError({ error, fallback, onRetry }: Props) {
  return (
    <div className="border-destructive/30 bg-destructive/5 flex items-center justify-between gap-4 rounded-xl border p-4">
      <p className="text-destructive flex items-center gap-2 text-sm">
        <AlertCircle className="size-4 shrink-0" />
        {describeApiError(error, fallback)}
      </p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        <RotateCcw className="size-4" />
        Try again
      </Button>
    </div>
  );
}

export default SectionError;
