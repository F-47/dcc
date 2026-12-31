import { useMatch } from "react-router";
import type { TStatusBarItem } from "@deveye/shared";
import UiCommandButtons from "@/features/customize/ui-command-buttons";
import ModFrame from "@/features/mods/mod-frame";
import GitAccountMenu from "@/features/project-git-account/git-account-menu";
import OpenInEditorButton from "@/features/projects/open-in-editor-button";
import { useUiConfig } from "@/hooks/use-ui-config";
import AgentStatus from "./agent-status";
import ThemeToggler from "./theme-toggler";
import WaitingTerminals from "./waiting-terminals";

const DEFAULT_LEFT: TStatusBarItem[] = ["agent", "git-account"];
const DEFAULT_RIGHT: TStatusBarItem[] = ["commands", "editor", "theme"];

function StatusBar() {
  const projectId = useMatch({ path: "/projects/:projectId", end: false })?.params.projectId;
  const { config, mods } = useUiConfig();
  const { left = DEFAULT_LEFT, right = DEFAULT_RIGHT } = config.statusBar ?? {};

  const items: Record<TStatusBarItem, React.ReactNode> = {
    agent: <AgentStatus key="agent" />,
    "git-account": projectId && <GitAccountMenu key={`git-account-${projectId}`} projectId={projectId} />,
    commands: <UiCommandButtons key={`commands-${projectId}`} projectId={projectId} />,
    editor: projectId && <OpenInEditorButton key={`editor-${projectId}`} projectId={projectId} />,
    theme: <ThemeToggler key="theme" />,
  };

  return (
    <footer
      data-ui="status-bar"
      aria-label="Status bar"
      className="bg-sidebar text-foreground @container fixed inset-x-0 bottom-0 z-40 flex h-(--status-bar-height) items-center justify-between gap-2 border-t px-2 backdrop-blur-xl"
    >
      <div className="flex min-w-0 items-center gap-1">
        {[...new Set(left)].map((item) => items[item])}
        <WaitingTerminals />
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {mods
          .filter(({ place }) => place === "status-bar")
          .map((mod) => (
            <div
              key={mod.id}
              data-ui="mod"
              data-mod={mod.id}
              style={{ width: mod.width }}
              className="hidden h-(--status-bar-height) items-center @4xl:flex"
            >
              <ModFrame mod={mod} className="size-full min-w-0" />
            </div>
          ))}
        {[...new Set(right)].map((item) => items[item])}
      </div>
    </footer>
  );
}

export default StatusBar;
