import { ArrowLeft, ArrowRight, Compass } from "lucide-react";
import { Link } from "react-router";
import { Button } from "@/components/ui/button";

function NotFound() {
  return (
    <main
      data-tauri-drag-region
      className="relative flex min-h-screen items-center justify-center overflow-hidden px-6"
    >
      <div className="from-muted/60 via-background to-background absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,var(--tw-gradient-stops))]" />

      <div className="w-full max-w-lg text-center">
        <div className="bg-card mx-auto mb-8 flex size-16 items-center justify-center rounded-2xl border shadow-sm">
          <Compass className="text-muted-foreground size-8" />
        </div>

        <p className="text-muted-foreground/30 font-mono text-8xl font-bold tracking-tighter">404</p>

        <h1 className="mt-4 text-3xl font-semibold tracking-tight">Lost in the workspace?</h1>

        <p className="text-muted-foreground mx-auto mt-3 max-w-sm text-sm leading-6">
          We couldn't find the page you're looking for. It may have been moved, renamed, or never existed.
        </p>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <Button variant="outline" onClick={() => window.history.back()}>
            <ArrowLeft />
            Go back
          </Button>

          <Button
            render={
              <Link to="/">
                <span>Back to dashboard</span>
                <ArrowRight />
              </Link>
            }
          />
        </div>

        <p className="text-muted-foreground/60 mt-12 font-mono text-xs">dcc · DEVELOPER COMMAND CENTER</p>
      </div>
    </main>
  );
}

export default NotFound;
