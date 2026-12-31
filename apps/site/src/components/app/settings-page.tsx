import { cn } from "cn";
import { Bot, Trash2 } from "lucide-react";
import { SmallButton } from "./pieces";

export const LOOKS = [
  { name: "DevEye default", color: "#6db8ff" },
  { name: "Blossom", color: "#ff9db0" },
  { name: "Sunset", color: "#ffc27a" },
  { name: "Mint", color: "#9be3b4" },
];

const IDEAS = ["Focus mode", "Retro terminal", "Git toolbar", "Shortcuts", "Match my project"];

const card = "border-line bg-panel rounded-xl border p-5";

type Props = { activeLook: number; onPickLook?: (index: number) => void };

function SettingsPage({ activeLook, onPickLook }: Props) {
  return (
    <div className="space-y-3 font-[Inter_Variable] text-sm">
      <p className="text-lg font-semibold">Make DevEye yours</p>
      <div className={cn(card, "space-y-4")}>
        <div className="space-y-1">
          <p className="text-base font-semibold">Ask your AI tool</p>
          <p className="text-dim">
            Change colors, the sidebars and the status bar, or add your own command buttons and keyboard shortcuts.
            Changes show right away.
          </p>
        </div>
        <div className="space-y-3">
          <p className="font-medium">What do you want to change?</p>
          <p className="min-h-20 rounded-lg border border-(--accent) bg-[#33426a]/30 px-2.5 py-2 ring-3 ring-(--accent)/40 transition-colors duration-700">
            Make it pink, hide SSH and add a button that runs my tests
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-dim">Ideas:</span>
            {IDEAS.map((idea) => (
              <SmallButton key={idea}>{idea}</SmallButton>
            ))}
          </div>
          <SmallButton variant="primary" className="h-8 text-sm transition-colors duration-700">
            <Bot /> Ask Claude Code
          </SmallButton>
        </div>
      </div>
      <div className={cn(card, "space-y-3")}>
        <div className="space-y-1">
          <p className="text-base font-semibold">Saved looks</p>
          <p className="text-dim">
            Switch between looks with one click. Your command buttons and shortcuts stay the same.
          </p>
        </div>
        <ul className="flex flex-wrap gap-2">
          {LOOKS.map(({ name, color }, index) => (
            <li key={name} className="flex items-center">
              <SmallButton
                onClick={onPickLook && (() => onPickLook(index))}
                className={cn("transition-colors duration-700", index === activeLook && "border-(--accent)")}
              >
                {index > 0 && <i className="size-3 rounded-full" style={{ backgroundColor: color }} />}
                {name}
              </SmallButton>
              {index > 0 && (
                <span className="text-dim grid size-7 place-items-center">
                  <Trash2 className="size-4" />
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>
      <div className={cn(card, "space-y-3")}>
        <div className="space-y-1">
          <p className="text-base font-semibold">Keyboard shortcuts</p>
          <p className="text-dim">They work everywhere in DevEye, also in the terminal.</p>
        </div>
        <p className="flex items-center gap-4">
          <kbd className="bg-raised rounded px-1.5 py-0.5 font-mono text-xs">Ctrl+1</kbd> Open Projects
        </p>
      </div>
    </div>
  );
}

export default SettingsPage;
