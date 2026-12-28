import { Monitor, Moon, Settings, Sun } from "lucide-react";
import Logout from "@/components/logout";
import PageIntro from "@/components/page-intro";
import { Button } from "@/components/ui/button";
import AiDefaultsSection from "@/features/ai/tools/ai-defaults-section";
import DefaultEditorSection from "@/features/projects/default-editor-section";
import { useTheme } from "@/hooks/use-theme";

const THEMES = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
] as const;

function SettingsPage() {
  const { theme, setTheme } = useTheme();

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
