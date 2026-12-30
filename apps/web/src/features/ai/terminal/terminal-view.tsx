import { FitAddon } from "@xterm/addon-fit";
import { Terminal } from "@xterm/xterm";
import "@xterm/xterm/css/xterm.css";
import { useEffect, useEffectEvent, useRef } from "react";
import { toast } from "@/components/ui/toast";
import { useTerminalStream } from "@/services/ai/ai-terminal-stream";

type Props = {
  sessionId: string;
  isFocused: boolean;
  onExit: () => void;
};

const CONNECTION_LABELS = {
  connecting: "Connecting…",
  live: null,
  reconnecting: "Reconnecting…",
  exited: "Exited",
  closed: "Disconnected",
};

function TerminalView({ sessionId, isFocused, onExit }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const terminalRef = useRef<Terminal | null>(null);

  const { connection, error, sendInput, sendResize } = useTerminalStream(sessionId, {
    onReset: (output) => {
      terminalRef.current?.reset();
      terminalRef.current?.write(output);
    },
    onOutput: (data) => terminalRef.current?.write(data),
    onExit: (exitCode) => {
      terminalRef.current?.write(`\r\n\x1b[2m[Exited with code ${exitCode}]\x1b[0m\r\n`);
      onExit();
    },
  });

  const forwardInput = useEffectEvent((data: string) => sendInput(data));
  const forwardResize = useEffectEvent((cols: number, rows: number) => sendResize(cols, rows));

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const terminal = new Terminal({
      cursorBlink: true,
      fontFamily: "ui-monospace, 'Cascadia Code', Consolas, monospace",
      fontSize: 13,
      scrollback: 5_000,
      theme: { background: "#070c19", foreground: "#eef3ff", cursor: "#6db8ff", selectionBackground: "#2b4a7c" },
    });
    const fit = new FitAddon();
    terminal.loadAddon(fit);
    terminal.attachCustomKeyEventHandler((event) => handleClipboardKey(event, terminal));
    terminal.open(container);
    terminalRef.current = terminal;

    // AI tools read a copied image from the clipboard themselves when they get this key.
    const forwardImagePaste = (event: ClipboardEvent) => {
      if (event.clipboardData?.getData("text/plain")) return;
      event.stopPropagation();
      event.preventDefault();
      forwardInput("\x16");
    };
    container.addEventListener("paste", forwardImagePaste, { capture: true });

    const input = terminal.onData((data) => forwardInput(data));
    const resize = terminal.onResize(({ cols, rows }) => forwardResize(cols, rows));
    const observer = new ResizeObserver(() => fit.fit());
    observer.observe(container);
    fit.fit();

    return () => {
      container.removeEventListener("paste", forwardImagePaste, { capture: true });
      observer.disconnect();
      input.dispose();
      resize.dispose();
      terminal.dispose();
      terminalRef.current = null;
    };
  }, [sessionId]);

  useEffect(() => {
    if (isFocused) terminalRef.current?.focus();
  }, [isFocused, sessionId]);

  useEffect(() => {
    const terminal = terminalRef.current;
    if (connection === "live" && terminal) forwardResize(terminal.cols, terminal.rows);
  }, [connection]);

  const status = error ?? CONNECTION_LABELS[connection];

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      {status && <p className="text-muted-foreground text-xs">{status}</p>}
      <div className="min-h-0 flex-1 rounded-lg bg-[#070c19] p-2">
        <div ref={containerRef} className="size-full overflow-hidden" />
      </div>
    </div>
  );
}

// Returning false keeps the key from the program, where Ctrl+C would stop it.
function handleClipboardKey(event: KeyboardEvent, terminal: Terminal) {
  if (!event.ctrlKey || event.altKey || event.metaKey) return true;
  if (event.code === "KeyV") return false;
  if (event.code !== "KeyC" || !terminal.hasSelection()) return true;

  if (event.type === "keydown") {
    event.preventDefault();
    navigator.clipboard.writeText(terminal.getSelection()).then(
      () => terminal.clearSelection(),
      () => toast.add({ title: "Couldn't copy", type: "error" }),
    );
  }
  return false;
}

export default TerminalView;
