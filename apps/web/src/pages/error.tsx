import { AlertTriangle, ArrowLeft, Home } from "lucide-react";
import { isRouteErrorResponse, Link, useRouteError } from "react-router";
import { Button } from "@/components/ui/button";

function RouteError() {
  const error = useRouteError();
  const is404 = isRouteErrorResponse(error) && error.status === 404;
  const title = is404 ? "Page not found" : "Something went wrong";
  const description = is404
    ? "The page you're looking for doesn't exist or may have been moved."
    : "An unexpected error occurred. Please try again.";

  return (
    <main data-tauri-drag-region className="flex min-h-screen items-center justify-center px-6">
      <div className="w-full max-w-md text-center">
        <div className="bg-muted mx-auto mb-6 flex size-16 items-center justify-center rounded-2xl">
          <AlertTriangle className="text-muted-foreground size-8" />
        </div>
        <p className="text-muted-foreground text-sm font-semibold tracking-widest">ERROR {is404 ? "404" : "500"}</p>
        <h1 className="mt-3 text-3xl font-bold tracking-tight">{title}</h1>
        <p className="text-muted-foreground mt-3">{description}</p>
        <div className="mt-8 flex justify-center gap-3">
          <Button variant="outline" onClick={() => window.history.back()}>
            <ArrowLeft />
            Go back
          </Button>
          <Button
            render={
              <Link to="/">
                <Home />
                Go home
              </Link>
            }
          />
        </div>
      </div>
    </main>
  );
}

export default RouteError;
