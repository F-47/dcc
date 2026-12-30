import { useEffect, useEffectEvent } from "react";
import { useMatch, useNavigate } from "react-router";
import type { TShortcutAction } from "@deveye/shared";
import { toast } from "@/components/ui/toast";
import { useCommandRunner } from "@/hooks/use-command-runner";
import { useTerminalDrawer } from "@/hooks/use-terminal-drawer";
import { useUiConfig } from "@/hooks/use-ui-config";
import { findCommand, keysPressed } from "./shortcuts";

function ShortcutKeys() {
  const { config } = useUiConfig();
  const { run } = useCommandRunner();
  const drawer = useTerminalDrawer();
  const navigate = useNavigate();
  const projectId = useMatch({ path: "/projects/:projectId", end: false })?.params.projectId;

  const perform = (action: TShortcutAction) => {
    if (action === "terminal") return drawer.toggle();
    if (action === "next-waiting") {
      const waiting = [...drawer.alerts].find(([, kind]) => kind === "waiting");
      return waiting && drawer.show(waiting[0]);
    }

    const [kind, name] = action.split(":");
    if (kind === "command") {
      const command = findCommand(config.commands, action);
      return command && run(command);
    }
    if (kind === "home") return void navigate(name === "dashboard" ? "/" : `/${name}`);
    if (!projectId) return void toast.add({ title: "Open a project to use this shortcut" });
    return void navigate(`/projects/${projectId}${name === "overview" ? "" : `/${name}`}`);
  };

  const handleKeyDown = useEffectEvent((event: KeyboardEvent) => {
    const keys = keysPressed(event);
    const action = keys && config.shortcuts?.[keys];
    if (!action || document.querySelector("[data-slot=dialog-content]")) return;

    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) perform(action);
  });

  useEffect(() => {
    const listener = (event: KeyboardEvent) => handleKeyDown(event);
    // Capturing, so the terminal doesn't get the key first.
    window.addEventListener("keydown", listener, { capture: true });
    return () => window.removeEventListener("keydown", listener, { capture: true });
  }, []);

  return null;
}

export default ShortcutKeys;
