import { cn } from "cn";
import { ChevronDown, ChevronUp, Maximize2, Minimize2, SquareTerminal } from "lucide-react";
import { lazy, Suspense, useEffect, useEffectEvent, useState } from "react";
import { useMatch } from "react-router";
import { TERMINAL_TOOL_NAMES, type TTerminalAlert, type TTerminalAlertKind, type TTerminalSession } from "@dcc/shared";
import { Button } from "@/components/ui/button";
import { Drawer, DrawerContent } from "@/components/ui/drawer";
import { toast } from "@/components/ui/toast";
import SshPromptDialog from "@/features/ssh-servers/ssh-prompt-dialog";
import { TERMINAL_SNAP_POINTS, useTerminalDrawer, type TTerminalSnapPoint } from "@/hooks/use-terminal-drawer";
import { useCloseTerminal, useGetTerminals, useLiveTerminals, useRefreshTerminals } from "@/services/ai/ai-terminals";
import { describeApiError } from "@/services/api/axios";
import { useLiveSshPrompts } from "@/services/ssh-prompts";
import { playAlertSound } from "@/utils/alerts/alert-sound";
import { notifyTerminal, OPEN_TERMINAL_EVENT } from "@/utils/alerts/terminal-notifications";
import { isUserAway } from "@/utils/alerts/user-presence";
import StartTerminal from "./start-terminal";
import { terminalPlace } from "./terminal-place";
import TerminalTabs from "./terminal-tabs";

const TerminalView = lazy(() => import("./terminal-view"));

const SNAP_POINTS: TTerminalSnapPoint[] = Object.values(TERMINAL_SNAP_POINTS);

const ALERT_TITLES: Record<TTerminalAlertKind, string> = {
  waiting: "needs you",
  done: "finished",
  failed: "failed",
};

function TerminalDrawer() {
  const drawer = useTerminalDrawer();
  const projectId = useMatch({ path: "/projects/:projectId", end: false })?.params.projectId;
  const terminalsQuery = useGetTerminals();
  const closeMutation = useCloseTerminal();
  const refreshTerminals = useRefreshTerminals();
  const sshPrompt = useLiveSshPrompts().at(0);
  const [hasOpened, setHasOpened] = useState(drawer.isOpen);
  const [isMeasured, setIsMeasured] = useState(false);

  if (drawer.isOpen && !hasOpened) setHasOpened(true);

  const sessions = terminalsQuery.data ?? [];
  const selected = sessions.find((session) => session.id === drawer.selectedId) ?? sessions.at(-1);
  const runningCount = sessions.filter((session) => session.isRunning).length;
  const isFull = drawer.snapPoint === TERMINAL_SNAP_POINTS.full;
  const hasSessions = sessions.length > 0;

  const clearShownAlert = useEffectEvent(() => {
    if (selected) drawer.clearAlert(selected.id);
  });

  useEffect(() => {
    if (drawer.isOpen) clearShownAlert();
  }, [drawer.isOpen, selected?.id]);

  useLiveTerminals((alert: TTerminalAlert) => {
    const session = sessions.find((candidate) => candidate.id === alert.sessionId);
    if (!session) return;

    const isHidden = document.visibilityState === "hidden";
    const isAway = isUserAway();
    if (drawer.isOpen && selected?.id === session.id && !isHidden && !isAway) {
      drawer.clearAlert(session.id);
      return;
    }

    const title = `${TERMINAL_TOOL_NAMES[session.tool]} ${ALERT_TITLES[alert.kind]}`;
    const description = alert.message ?? terminalPlace(session);
    const open = () => drawer.show(session.id);

    toast.add({ title, description, actionProps: { children: "Open", onClick: open } });
    if (alert.kind !== "done") playAlertSound();
    if (isHidden || isAway) void notifyTerminal({ title, body: description, sessionId: session.id });
  });

  const openFromAlert = useEffectEvent((event: Event) => drawer.show((event as CustomEvent<string>).detail));

  useEffect(() => {
    const listener = (event: Event) => openFromAlert(event);
    window.addEventListener(OPEN_TERMINAL_EVENT, listener);
    return () => window.removeEventListener(OPEN_TERMINAL_EVENT, listener);
  }, []);

  if (!hasSessions && isMeasured) setIsMeasured(false);

  useEffect(() => {
    if (!hasSessions) return;
    // Base UI measures snap points after the first paint; until then the drawer renders raised.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => setIsMeasured(true));
    });
    return () => cancelAnimationFrame(frame);
  }, [hasSessions]);

  useEffect(() => {
    if (!isFull || !hasSessions) return;
    const root = document.documentElement;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = "";
    };
  }, [isFull, hasSessions]);

  const close = (session: TTerminalSession) =>
    closeMutation.mutate(session.id, {
      onError: (error) =>
        toast.add({
          title: `Couldn't close ${TERMINAL_TOOL_NAMES[session.tool]}`,
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  if (!hasSessions) return null;

  const header = (
    <div className="flex h-7 shrink-0 cursor-grab items-center justify-between px-3 active:cursor-grabbing">
      <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
        <SquareTerminal className="size-3.5" />
        Terminal
        {runningCount > 0 && <span className="tabular-nums">· {runningCount} running</span>}
      </span>
      <span className="flex items-center">
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={isFull ? "Restore the terminal height" : "Full height"}
          onClick={() => drawer.setSnapPoint(isFull ? TERMINAL_SNAP_POINTS.half : TERMINAL_SNAP_POINTS.full)}
        >
          {isFull ? <Minimize2 /> : <Maximize2 />}
        </Button>
        <Button
          variant="ghost"
          size="icon-xs"
          aria-label={drawer.isOpen ? "Lower the terminal" : "Raise the terminal"}
          onClick={drawer.toggle}
        >
          {drawer.isOpen ? <ChevronDown /> : <ChevronUp />}
        </Button>
      </span>
    </div>
  );

  return (
    <>
      <Drawer
        open
        modal={false}
        disablePointerDismissal
        showSwipeHandle
        snapPoints={SNAP_POINTS}
        snapPoint={drawer.snapPoint}
        onSnapPointChange={(snapPoint) => snapPoint !== null && drawer.setSnapPoint(snapPoint as TTerminalSnapPoint)}
        onOpenChange={(open, details) => {
          // Escape and focus-out must reach the CLI instead of lowering the drawer.
          if (!open && details.reason === "swipe") drawer.close();
        }}
      >
        <DrawerContent
          aria-label="AI terminals"
          handle={header}
          initialFocus={false}
          finalFocus={false}
          // The lowered part of the drawer hangs below its viewport, where it would cover the status bar.
          viewportClassName="bottom-(--status-bar-height) contain-paint"
          className={cn(
            "shadow-2xl data-[swipe-axis=y]:[--drawer-content-max-height:calc(100dvh-6rem-var(--status-bar-height))] lg:data-[swipe-axis=y]:left-64",
            !isMeasured && "invisible duration-0",
          )}
        >
          <div className="flex h-[calc(100%-var(--drawer-snap-point-offset))] min-h-0 flex-col">
            <div inert={!drawer.isOpen} className="flex min-h-0 flex-1 flex-col border-t">
              <div className="flex items-center gap-1 border-b px-4 py-2">
                <div className="min-w-0 overflow-x-auto">
                  <TerminalTabs sessions={sessions} selectedId={selected?.id} onSelect={drawer.show} onClose={close} />
                </div>
                <StartTerminal projectId={projectId} onStarted={drawer.show} />
              </div>

              <div className="flex min-h-0 flex-1 flex-col p-2">
                {hasOpened && selected && (
                  <Suspense>
                    <TerminalView
                      key={selected.id}
                      sessionId={selected.id}
                      isFocused={drawer.isOpen && !sshPrompt}
                      onExit={() => void refreshTerminals()}
                    />
                  </Suspense>
                )}
              </div>
            </div>
          </div>
        </DrawerContent>
      </Drawer>
      {sshPrompt && <SshPromptDialog key={sshPrompt.id} prompt={sshPrompt} />}
    </>
  );
}

export default TerminalDrawer;
