import { useMatch } from "react-router";
import type { TStatusBarItem } from "@deveye/shared";
import UiCommandButtons from "@/features/customize/ui-command-buttons";
import GitAccountMenu from "@/features/project-git-account/git-account-menu";
import OpenInEditorButton from "@/features/projects/open-in-editor-button";
import AgentStatus from "./agent-status";
import ThemeToggler from "./theme-toggler";

type Props = {
  item: TStatusBarItem;
};

function StatusItem({ item }: Props) {
  const projectId = useMatch({ path: "/projects/:projectId", end: false })?.params.projectId;

  if (item === "agent") return <AgentStatus />;
  if (item === "theme") return <ThemeToggler />;
  if (item === "commands") return <UiCommandButtons key={projectId} projectId={projectId} />;
  if (!projectId) return null;
  if (item === "editor") return <OpenInEditorButton key={projectId} projectId={projectId} />;
  return <GitAccountMenu key={projectId} projectId={projectId} />;
}

export default StatusItem;
