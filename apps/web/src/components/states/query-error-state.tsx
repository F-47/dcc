import { AlertCircle, ArrowLeft, RotateCcw } from "lucide-react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";
import { describeApiError } from "@/services/api/axios";

type Props = {
  title: string;
  error: unknown;
  fallback?: string;
  onRetry?: () => void;
  backTo?: { to: string; label: string };
};

function QueryErrorState(props: Props) {
  return (
    <main
      data-tauri-drag-region
      className="relative flex h-[calc(100dvh-var(--status-bar-height))] items-center justify-center overflow-hidden px-6 py-12"
    >
      <div className="from-destructive/5 via-background to-background absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,var(--tw-gradient-stops))]" />
      <div className="w-full max-w-lg text-center">
        <div className="bg-card mx-auto mb-8 flex size-16 items-center justify-center rounded-2xl border shadow-sm">
          <AlertCircle className="text-destructive size-8" />
        </div>
        <p className="text-muted-foreground/30 font-mono text-7xl font-bold tracking-tighter">ERROR</p>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">{props.title}</h1>
        <p className="text-muted-foreground mx-auto mt-3 max-w-sm text-sm leading-6">
          {describeApiError(props.error, props.fallback ?? "Something went wrong while loading this data.")}
        </p>
        {(props.onRetry || props.backTo) && (
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {props.backTo && (
              <Button
                nativeButton={false}
                render={
                  <Link to={props.backTo.to}>
                    <ArrowLeft />
                    <span>{props.backTo.label}</span>
                  </Link>
                }
              />
            )}
            {props.onRetry && (
              <Button variant="outline" onClick={props.onRetry}>
                <RotateCcw />
                Try again
              </Button>
            )}
          </div>
        )}

        <p className="text-muted-foreground/60 mt-12 font-mono text-xs">dcc · DEVELOPER COMMAND CENTER</p>
      </div>
    </main>
  );
}

export default QueryErrorState;
