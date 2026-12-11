import { Drawer } from "@base-ui/react/drawer";
import { ChevronDown, ChevronUp, Maximize2, Minimize2, SquareTerminal } from "lucide-react";
import { useState } from "react";
import { useMatch } from "react-router";
import { TERMINAL_TOOL_NAMES, type TTerminalSession } from "@dcc/shared";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { TERMINAL_SNAP_POINTS, useTerminalDrawer, type TTerminalSnapPoint } from "@/hooks/use-terminal-drawer";
import { useCloseTerminal, useGetTerminals, useLiveTerminals, useRefreshTerminals } from "@/services/ai-terminals";
import { describeApiError } from "@/services/axios";
import StartTerminal from "./start-terminal";
import TerminalTabs from "./terminal-tabs";
import TerminalView from "./terminal-view";

const SNAP_POINTS: TTerminalSnapPoint[] = Object.values(TERMINAL_SNAP_POINTS);

const VISIBLE_HEIGHTS = new Map<TTerminalSnapPoint, string>([
  [TERMINAL_SNAP_POINTS.lowered, TERMINAL_SNAP_POINTS.lowered],
  [TERMINAL_SNAP_POINTS.half, "45dvh"],
  [TERMINAL_SNAP_POINTS.full, "100dvh"],
]);

function TerminalDrawer() {
  const drawer = useTerminalDrawer();
  const projectId = useMatch({ path: "/projects/:projectId", end: false })?.params.projectId;
  const terminalsQuery = useGetTerminals();
  useLiveTerminals();
  const closeMutation = useCloseTerminal();
  const refreshTerminals = useRefreshTerminals();
  const [hasOpened, setHasOpened] = useState(drawer.isOpen);

  if (drawer.isOpen && !hasOpened) setHasOpened(true);

  const sessions = terminalsQuery.data ?? [];
  const selected = sessions.find((session) => session.id === drawer.selectedId) ?? sessions.at(-1);
  const runningCount = sessions.filter((session) => session.isRunning).length;
  const isFull = drawer.snapPoint === TERMINAL_SNAP_POINTS.full;

  const close = (session: TTerminalSession) =>
    closeMutation.mutate(session.id, {
      onError: (error) =>
        toast.add({
          title: `Couldn't close ${TERMINAL_TOOL_NAMES[session.tool]}`,
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  return (
    <>
      <div aria-hidden style={{ height: VISIBLE_HEIGHTS.get(drawer.snapPoint) }} />

      <Drawer.Root
        open
        modal={false}
        disablePointerDismissal
        snapPoints={SNAP_POINTS}
        snapPoint={drawer.snapPoint}
        onSnapPointChange={(snapPoint) => snapPoint !== null && drawer.setSnapPoint(snapPoint as TTerminalSnapPoint)}
        onOpenChange={(open, details) => {
          // Escape and focus-out must reach the CLI instead of lowering the drawer.
          if (!open && details.reason === "swipe") drawer.close();
        }}
      >
        <Drawer.Portal>
          <Drawer.Viewport className="pointer-events-none fixed inset-0 z-20 flex items-end lg:left-64">
            <Drawer.Popup
              aria-label="AI terminals"
              initialFocus={false}
              finalFocus={false}
              className="bg-background pointer-events-auto flex h-dvh w-full [transform:translateY(calc(var(--drawer-snap-point-offset)+var(--drawer-swipe-movement-y)))] flex-col border-t shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] outline-none data-swiping:duration-0 data-swiping:select-none"
            >
              <div className="flex h-[calc(100%-var(--drawer-snap-point-offset))] min-h-0 flex-col [--drawer-snap-point-offset:inherit]">
                <div className="relative flex h-7 shrink-0 cursor-grab items-center justify-between px-3 active:cursor-grabbing">
                  <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
                    <SquareTerminal className="size-3.5" />
                    Terminal
                    {runningCount > 0 && <span className="tabular-nums">· {runningCount} running</span>}
                  </span>
                  <span className="bg-muted-foreground/40 absolute left-1/2 h-1 w-10 -translate-x-1/2 rounded-full" />
                  <span className="flex items-center">
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      aria-label={isFull ? "Restore the terminal height" : "Full height"}
                      onClick={() =>
                        drawer.setSnapPoint(isFull ? TERMINAL_SNAP_POINTS.half : TERMINAL_SNAP_POINTS.full)
                      }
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

                <Drawer.Content
                  inert={!drawer.isOpen}
                  data-base-ui-swipe-ignore
                  className="flex min-h-0 flex-1 flex-col border-t"
                >
                  <div className="flex items-center gap-3 border-b px-4 py-2">
                    <div className="min-w-0 flex-1 overflow-x-auto">
                      {sessions.length > 0 ? (
                        <TerminalTabs
                          sessions={sessions}
                          selectedId={selected?.id}
                          onSelect={drawer.show}
                          onClose={close}
                        />
                      ) : (
                        <p className="text-muted-foreground text-sm">
                          {projectId
                            ? "No terminals yet. Start an AI tool in this project."
                            : "Open a project to start a terminal."}
                        </p>
                      )}
                    </div>
                    {projectId && <StartTerminal projectId={projectId} onStarted={drawer.show} />}
                  </div>

                  <div className="flex min-h-0 flex-1 flex-col p-2">
                    {hasOpened && selected && (
                      <TerminalView
                        key={selected.id}
                        sessionId={selected.id}
                        isFocused={drawer.isOpen}
                        onExit={() => void refreshTerminals()}
                      />
                    )}
                  </div>
                </Drawer.Content>
              </div>
            </Drawer.Popup>
          </Drawer.Viewport>
        </Drawer.Portal>
      </Drawer.Root>
    </>
  );
}

export default TerminalDrawer;
