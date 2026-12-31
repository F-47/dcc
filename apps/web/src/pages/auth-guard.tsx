import { Navigate, Outlet } from "react-router";
import StatusBar from "@/components/layouts/status-bar";
import TerminalDrawer from "@/features/ai/terminal/terminal-drawer";
import DefaultToolDialog from "@/features/ai/tools/default-tool-dialog";
import ShortcutKeys from "@/features/customize/shortcut-keys";
import SummaryToasts from "@/features/projects/summary/summary-toasts";
import WelcomeDialog from "@/features/welcome/welcome-dialog";
import { useAuth } from "@/hooks/use-auth";
import { useWelcome } from "@/hooks/use-welcome";
import { CommandRunnerProvider } from "@/providers/command-runner-provider";
import { TerminalDrawerProvider } from "@/providers/terminal-drawer-provider";
import { UiConfigProvider } from "@/providers/ui-config-provider";
import AgentConnection from "./agent-connection";

function AuthGuard() {
  const { status, query } = useAuth();
  const welcome = useWelcome();

  if (status === "unauthenticated") {
    return <Navigate to="/pair" replace />;
  }

  if (status === "connecting") {
    // Keeps the loading screen from index.html.
    return null;
  }

  if (status === "offline" || status === "error") {
    return <AgentConnection onRetry={() => query.refetch()} isRetrying={query.isFetching} />;
  }

  return (
    <UiConfigProvider>
      <TerminalDrawerProvider>
        <CommandRunnerProvider>
          <div className="pb-(--status-bar-height)">
            <Outlet />
          </div>
          <StatusBar />
          <ShortcutKeys />
        </CommandRunnerProvider>
        <TerminalDrawer />
        <SummaryToasts />
        <WelcomeDialog isOpen={welcome.isOpen} onClose={welcome.close} onLeave={welcome.markSeen} />
        {!welcome.isOpen && <DefaultToolDialog />}
      </TerminalDrawerProvider>
    </UiConfigProvider>
  );
}

export default AuthGuard;
