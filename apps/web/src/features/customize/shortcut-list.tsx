import { useUiConfig } from "@/hooks/use-ui-config";
import { describeAction } from "./shortcuts";

function ShortcutList() {
  const { commands, shortcuts } = useUiConfig().config;
  const entries = Object.entries(shortcuts ?? {});

  return (
    <section className="bg-card space-y-3 rounded-xl border p-5">
      <div className="space-y-1">
        <h3 className="font-semibold">Keyboard shortcuts</h3>
        <p className="text-muted-foreground text-sm">
          {entries.length > 0
            ? "They work everywhere in DevEye, also in the terminal."
            : "You have none yet. Ask for some above, like “open Projects with Ctrl+1”."}
        </p>
      </div>
      {entries.length > 0 && (
        <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 text-sm">
          {entries.map(([keys, action]) => (
            <div key={keys} className="contents">
              <dt>
                <kbd className="bg-muted rounded px-1.5 py-0.5 font-mono text-xs">{keys}</kbd>
              </dt>
              <dd>{describeAction(action, commands)}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}

export default ShortcutList;
