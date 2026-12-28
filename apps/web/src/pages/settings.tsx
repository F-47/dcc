import { Monitor, Moon, Settings, Sun } from "lucide-react";
import CopyTextButton from "@/components/copy-text-button";
import Logout from "@/components/logout";
import PageIntro from "@/components/page-intro";
import { Button } from "@/components/ui/button";
import AiDefaultsSection from "@/features/ai/tools/ai-defaults-section";
import DefaultEditorSection from "@/features/projects/default-editor-section";
import { useTheme } from "@/hooks/use-theme";
import { useUiConfig } from "@/hooks/use-ui-config";

const THEMES = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
] as const;

function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { error, folder } = useUiConfig();

  return (
    <div className="space-y-4">
      <PageIntro
        icon={Settings}
        category="Workspace"
        title="Settings"
        description="Choose how DCC works and looks on this computer."
      />

      <AiDefaultsSection />

      <DefaultEditorSection />

      <section className="bg-card flex flex-wrap items-center justify-between gap-4 rounded-xl border p-5">
        <div className="space-y-1">
          <h2 className="font-semibold">Theme</h2>
          <p className="text-muted-foreground text-sm">System follows your computer's setting.</p>
        </div>
        <div role="group" aria-label="Theme" className="flex gap-2">
          {THEMES.map(({ value, label, icon: Icon }) => (
            <Button
              key={value}
              variant={theme === value ? "default" : "outline"}
              aria-pressed={theme === value}
              onClick={() => setTheme(value)}
            >
              <Icon />
              {label}
            </Button>
          ))}
        </div>
      </section>

      {folder && (
        <section className="bg-card space-y-3 rounded-xl border p-5">
          <div className="space-y-1">
            <h2 className="font-semibold">Make DCC yours</h2>
            <p className="text-muted-foreground text-sm">
              Change colors, the sidebars and the status bar in ui.json. Give this to your AI tool, followed by what you
              want. Changes show right away.
            </p>
          </div>
          <CopyTextButton
            text={`Read ${folder.replaceAll("\\", "/")}/AGENTS.md, then change how DCC looks: `}
            copiedTitle="Prompt copied"
          />
          {error && (
            <p role="alert" className="text-destructive text-sm whitespace-pre-wrap">
              ui.json has a mistake, so your last look was kept. {error}
            </p>
          )}
        </section>
      )}

      <section className="bg-card flex flex-wrap items-center justify-between gap-4 rounded-xl border p-5">
        <div className="space-y-1">
          <h2 className="font-semibold">Log out</h2>
          <p className="text-muted-foreground text-sm">
            Connecting again needs a new pairing code. In the desktop app, quit DCC and start it again instead.
          </p>
        </div>
        <Logout />
      </section>
    </div>
  );
}

export default SettingsPage;
