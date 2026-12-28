import { Monitor, Moon, Settings, Sun } from "lucide-react";
import type { ReactNode } from "react";
import Logout from "@/components/logout";
import PageIntro from "@/components/page-intro";
import { Button } from "@/components/ui/button";
import AiDefaultsSection from "@/features/ai/tools/ai-defaults-section";
import CustomizeSection from "@/features/customize/customize-section";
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
    <div className="space-y-8">
      <PageIntro
        icon={Settings}
        category="Workspace"
        title="Settings"
        description="Choose how DCC works and looks on this computer."
      />

      <SettingsGroup title="General">
        <section className="bg-card flex flex-wrap items-center justify-between gap-4 rounded-xl border p-5">
          <div className="space-y-1">
            <h3 className="font-semibold">Theme</h3>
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

        <DefaultEditorSection />
        <AiDefaultsSection />
      </SettingsGroup>

      <SettingsGroup title="Make DCC yours">
        <CustomizeSection />
      </SettingsGroup>

      <SettingsGroup title="Access">
        <section className="bg-card flex flex-wrap items-center justify-between gap-4 rounded-xl border p-5">
          <div className="space-y-1">
            <h3 className="font-semibold">Log out</h3>
            <p className="text-muted-foreground text-sm">
              Connecting again needs a new pairing code. In the desktop app, quit DCC and start it again instead.
            </p>
          </div>
          <Logout />
        </section>
      </SettingsGroup>
    </div>
  );
}

function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export default SettingsPage;
