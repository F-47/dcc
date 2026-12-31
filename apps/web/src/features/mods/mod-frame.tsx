import { cn } from "cn";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useMatch, useNavigate } from "react-router";
import { UI_COLORS, type TUiMod } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import { useCommandRunner } from "@/hooks/use-command-runner";
import { useTheme } from "@/hooks/use-theme";
import { useUiConfig } from "@/hooks/use-ui-config";
import { describeApiError } from "@/services/api/axios";
import { loadModValue, readModData, saveModValue } from "./mod-data";

type Props = {
  mod: TUiMod;
  className?: string;
};

type TModMessage =
  | { deveye: "ready" }
  | { deveye: "failed"; message: string }
  | { deveye: "ask"; id: number; method: string; args: unknown[] };

function readLook() {
  const styles = getComputedStyle(document.documentElement);
  const names = [...UI_COLORS, "radius"].map((name) => `--${name}`);
  return Object.fromEntries([
    ...names.map((name) => [name, styles.getPropertyValue(name)]),
    // The frame can't load DevEye's font files, and the browser's own sans-serif looks dated.
    ["--font", styles.fontFamily.replace(/\bsans-serif$/, "system-ui, sans-serif")],
    ["color-scheme", styles.colorScheme],
  ]);
}

function ModFrame({ mod, className }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const { config, css } = useUiConfig();
  const { theme } = useTheme();
  const { run } = useCommandRunner();
  const navigate = useNavigate();
  const projectId = useMatch({ path: "/projects/:projectId", end: false })?.params.projectId;
  const isInStatusBar = mod.place === "status-bar";
  const [failure, setFailure] = useState<{ version: string; message: string } | null>(null);
  const [reloads, setReloads] = useState(0);

  // The frame has no origin of its own, so there is no other address to send to.
  const send = (message: object) => frame.current?.contentWindow?.postMessage(message, "*");

  const assertClicked = () => {
    if (document.activeElement !== frame.current || !navigator.userActivation.isActive) {
      throw new Error("This only works right after a click in the mod.");
    }
  };

  const answer = async (method: string, [first, second]: unknown[]): Promise<unknown> => {
    if (method === "get") return readModData(first, second, mod.reads);
    if (method === "project") return projectId ? Number(projectId) : null;
    if (method === "load") return loadModValue(mod.id);
    if (method === "save") return saveModValue(mod.id, first);

    assertClicked();
    if (method === "open") {
      if (typeof first !== "string" || !/^\/(?![/\\])/.test(first)) throw new Error("Use a path like /projects/3.");
      return void navigate(first);
    }
    if (method === "run") {
      const command = config.commands?.find(({ id }) => id === first);
      if (!command) throw new Error(`There is no command button "${String(first)}" in ui.json.`);
      return run(command);
    }
    throw new Error(`deveye.${method} doesn't exist.`);
  };

  const handleMessage = useEffectEvent(async ({ source, data }: MessageEvent<TModMessage>) => {
    if (!source || source !== frame.current?.contentWindow || !data) return;

    if (data.deveye === "ready") send({ deveye: "look", variables: readLook() });
    if (data.deveye === "failed") setFailure({ version: mod.version, message: String(data.message) });
    if (data.deveye !== "ask") return;

    const { id, method, args } = data;
    try {
      send({ deveye: "answer", id, value: await answer(method, args) });
    } catch (error) {
      send({ deveye: "answer", id, error: describeApiError(error, "Something went wrong") });
    }
  });

  useEffect(() => {
    const listener = (event: MessageEvent<TModMessage>) => void handleMessage(event);
    window.addEventListener("message", listener);
    return () => window.removeEventListener("message", listener);
  }, []);

  const sendLook = useEffectEvent(() => send({ deveye: "look", variables: readLook() }));

  useEffect(() => {
    // The theme class and the look's styles are set by effects that run after this one.
    const next = requestAnimationFrame(sendLook);
    return () => cancelAnimationFrame(next);
  }, [config, css, theme]);

  return (
    <>
      {failure?.version === mod.version && (
        <div
          role="alert"
          title={failure.message}
          className={cn(
            "flex items-center justify-between gap-2",
            isInStatusBar ? "text-xs" : "flex-wrap border-b px-4 py-2 text-sm",
          )}
        >
          <p className={cn("text-destructive min-w-0", isInStatusBar ? "truncate" : "break-words")}>
            {mod.title} has a mistake{!isInStatusBar && `: ${failure.message}`}
          </p>
          <Button
            size={isInStatusBar ? "xs" : "sm"}
            variant="outline"
            onClick={() => {
              setFailure(null);
              setReloads((count) => count + 1);
            }}
          >
            Reload
          </Button>
        </div>
      )}
      <iframe
        key={`${mod.version}-${reloads}-${projectId}`}
        ref={frame}
        title={mod.title}
        src={`/api/ui-mods/${mod.id}/page?v=${mod.version}`}
        sandbox="allow-scripts allow-forms"
        className={className}
      />
    </>
  );
}

export default ModFrame;
