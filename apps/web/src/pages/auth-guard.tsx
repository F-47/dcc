import { Navigate, Outlet } from "react-router";
import TerminalDrawer from "@/features/ai/terminal/terminal-drawer";
import DefaultToolDialog from "@/features/ai/tools/default-tool-dialog";
import SummaryToasts from "@/features/projects/summary/summary-toasts";
import { useAuth } from "@/hooks/use-auth";
import { TerminalDrawerProvider } from "@/providers/terminal-drawer-provider";
import AgentConnection from "./agent-connection";

function AuthGuard() {
  const { status, query } = useAuth();

  if (status === "unauthenticated") {
    return <Navigate to="/pair" replace />;
  }

  if (status === "connecting") {
    return <div className="flex min-h-screen items-center justify-center">Connecting to dcc Agent...</div>;
  }

  if (status === "offline" || status === "error") {
    return <AgentConnection onRetry={() => query.refetch()} isRetrying={query.isFetching} />;
  }

  return (
    <TerminalDrawerProvider>
      <Outlet />
      <TerminalDrawer />
      <SummaryToasts />
      <DefaultToolDialog />
    </TerminalDrawerProvider>
  );
}

export default AuthGuard;
