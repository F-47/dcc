import { FolderOpen, House, Plus } from "lucide-react";
import { isShell, TERMINAL_TOOL_NAMES, type TStartableTool } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/toast";
import { useGetAiTools } from "@/services/ai/ai";
import { useGetShells, useStartTerminal } from "@/services/ai/ai-terminals";
import { describeApiError } from "@/services/api/axios";
import { useGetRecentProjects } from "@/services/projects/projects";
import TerminalToolIcon from "./terminal-tool-icon";

type Props = {
  projectId: string | undefined;
  onStarted: (sessionId: string) => void;
};

function StartTerminal({ projectId, onStarted }: Props) {
  const installedAiTools =
    useGetAiTools()
      .data?.filter((tool) => tool.installed)
      .map(({ id }) => id) ?? [];
  const shells = useGetShells().data ?? [];
  const recentProjects = useGetRecentProjects().data ?? [];
  const startMutation = useStartTerminal();

  const start = (tool: TStartableTool, targetProjectId: string | null) =>
    startMutation.mutate(
      { projectId: targetProjectId, tool },
      {
        onSuccess: (session) => onStarted(session.id),
        onError: (error) =>
          toast.add({
            title: `Couldn't start ${TERMINAL_TOOL_NAMES[tool]}`,
            description: describeApiError(error, "Something went wrong"),
            type: "error",
          }),
      },
    );

  const places = projectId ? [{ id: projectId, name: "This project" }] : recentProjects;

  const renderTool = (tool: TStartableTool) => {
    const label = (
      <>
        <TerminalToolIcon tool={tool} />
        {TERMINAL_TOOL_NAMES[tool]}
      </>
    );

    if (projectId && !isShell(tool)) {
      return (
        <DropdownMenuItem key={tool} onClick={() => start(tool, projectId)}>
          {label}
        </DropdownMenuItem>
      );
    }

    return (
      <DropdownMenuSub key={tool}>
        <DropdownMenuSubTrigger>{label}</DropdownMenuSubTrigger>
        <DropdownMenuSubContent>
          <DropdownMenuGroup>
            <DropdownMenuLabel>Start in</DropdownMenuLabel>
            <DropdownMenuItem onClick={() => start(tool, null)}>
              <House />
              Home folder
            </DropdownMenuItem>
            {places.map((place) => (
              <DropdownMenuItem key={place.id} onClick={() => start(tool, String(place.id))}>
                <FolderOpen />
                {place.name}
              </DropdownMenuItem>
            ))}
          </DropdownMenuGroup>
        </DropdownMenuSubContent>
      </DropdownMenuSub>
    );
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="Start a terminal"
            title="Start a terminal"
            disabled={startMutation.isPending}
          />
        }
      >
        <Plus />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        {installedAiTools.length > 0 && (
          <>
            <DropdownMenuGroup>
              <DropdownMenuLabel>AI tools</DropdownMenuLabel>
              {installedAiTools.map(renderTool)}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuGroup>
          <DropdownMenuLabel>Shells</DropdownMenuLabel>
          {shells.map(renderTool)}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default StartTerminal;
