import type { TShortcutAction, TUiCommand, TUiConfig } from "@deveye/shared";

export function keysPressed({ code, ctrlKey, shiftKey, altKey, metaKey }: KeyboardEvent): string | null {
  if (metaKey) return null;

  // The physical key, so shortcuts also work with an Arabic or another non-Latin keyboard.
  const key = /^(?:Key([A-Z])|Digit(\d)|(F\d{1,2}))$/.exec(code)?.slice(1).find(Boolean);
  if (!key) return null;

  return [ctrlKey && "Ctrl", altKey && "Alt", shiftKey && "Shift", key].filter(Boolean).join("+");
}

export function keysOf(shortcuts: TUiConfig["shortcuts"], action: TShortcutAction): string | undefined {
  return Object.entries(shortcuts ?? {}).find(([, other]) => other === action)?.[0];
}

export function findCommand(commands: TUiCommand[] | undefined, action: TShortcutAction): TUiCommand | undefined {
  return commands?.find(({ id }) => action === `command:${id}`);
}

export function describeAction(action: TShortcutAction, commands: TUiCommand[] | undefined): string {
  if (action === "terminal") return "Open or lower the terminal";
  if (action === "next-waiting") return "Go to a terminal that needs you";

  const [kind, name] = action.split(":");
  if (kind === "command") return `Run ${findCommand(commands, action)?.label ?? `${name} (this button is gone)`}`;
  return `Open ${name.replace("-", " ")}${kind === "project" ? " of the open project" : ""}`;
}
