import { ArrowLeft, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { describeApiError } from "@/services/axios";
import { Link } from "react-router";

type QueryErrorStateProps = {
  title: string;
  error: unknown;
  fallback?: string;
  onRetry?: () => void;
  backTo?: { to: string; label: string };
};

function QueryErrorState(props: QueryErrorStateProps) {
  return (
    <div className="flex max-w-[52ch] flex-col items-start gap-3 py-10">
      <p className="font-draft text-ink text-lg font-bold">{props.title}</p>
      <p className="text-ink-soft text-sm leading-relaxed">
        {describeApiError(props.error, props.fallback ?? "The reception desk didn't answer.")}
      </p>
      {(props.onRetry || props.backTo) && (
        <div className="flex items-center gap-x-4">
          {props.onRetry && (
            <Button size="sm" variant="outline" onClick={props.onRetry}>
              <RotateCcw className="size-4" />
              Try again
            </Button>
          )}
          {props.backTo && (
            <Link
              to={props.backTo.to}
              className="font-annot text-ink decoration-paper-line hover:decoration-ink flex w-fit items-center gap-1.5 text-[11px] font-bold tracking-[0.18em] uppercase underline decoration-2 underline-offset-4"
            >
              <ArrowLeft className="size-3.5" aria-hidden />
              {props.backTo.label}
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

export default QueryErrorState;
