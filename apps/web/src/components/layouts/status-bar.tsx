import { useMatch } from "react-router";
import GitAccountMenu from "@/features/project-git-account/git-account-menu";
import OpenInEditorButton from "@/features/projects/open-in-editor-button";
import AgentStatus from "./agent-status";
import ThemeToggler from "./theme-toggler";

function StatusBar() {
  const projectId = useMatch({ path: "/projects/:projectId", end: false })?.params.projectId;

  return (
    <footer
      aria-label="Status bar"
      className="bg-sidebar text-muted-foreground fixed inset-x-0 bottom-0 z-40 flex h-(--status-bar-height) items-center justify-between gap-2 border-t px-2"
    >
      <div className="flex min-w-0 items-center gap-1">
        <AgentStatus />
        {projectId && <GitAccountMenu key={projectId} projectId={projectId} />}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {projectId && <OpenInEditorButton key={projectId} projectId={projectId} />}
        <ThemeToggler />
      </div>
    </footer>
  );
}

export default StatusBar;
