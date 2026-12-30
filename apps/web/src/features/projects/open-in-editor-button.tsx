import { ChevronDown, Loader2, SquareCode, SquareTerminal } from "lucide-react";
import { Fragment, useRef } from "react";
import type { TEditor } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "@/components/ui/toast";
import WithTooltip from "@/components/with-tooltip";
import { describeApiError } from "@/services/api/axios";
import {
  useGetProjectEditors,
  useGetProjectWebLinks,
  useOpenInEditor,
  useOpenInTerminal,
} from "@/services/projects/editors";
import WebLinkItems from "./web-link-items";

type Props = {
  projectId: string;
};

function OpenInEditorButton({ projectId }: Props) {
  const { data } = useGetProjectEditors(projectId);
  const { data: webLinks } = useGetProjectWebLinks(projectId);
  const groupRef = useRef<HTMLDivElement>(null);
  const openMutation = useOpenInEditor(projectId);
  const terminalMutation = useOpenInTerminal(projectId);

  if (!data || data.editors.length === 0) return null;

  const suggested = data.editors.find(({ id }) => id === data.suggested) ?? data.editors[0];
  const others = data.editors.filter((editor) => editor !== suggested);
  const isPending = openMutation.isPending || terminalMutation.isPending;

  const handleOpen = (editor: TEditor) => {
    openMutation.mutate(
      { editor: editor.id },
      {
        onSuccess: () => {
          toast.add({
            title: `Opened in ${editor.name}`,
            description: "If you don't see it, look for it in the taskbar or dock.",
            type: "success",
          });
        },
        onError: (error) => {
          toast.add({
            title: `Couldn't open ${editor.name}`,
            description: describeApiError(error, `Couldn't open the project in ${editor.name}`),
            type: "error",
          });
        },
      },
    );
  };

  const handleOpenTerminal = () => {
    terminalMutation.mutate(undefined, {
      onSuccess: () => {
        toast.add({
          title: "Opened a terminal",
          description: "If you don't see it, look for it in the taskbar or dock.",
          type: "success",
        });
      },
      onError: (error) => {
        toast.add({
          title: "Couldn't open the terminal",
          description: describeApiError(error, "Couldn't open the project in a terminal"),
          type: "error",
        });
      },
    });
  };

  const menuSections = [
    others.length > 0 &&
      others.map((editor) => (
        <DropdownMenuItem key={editor.id} onClick={() => handleOpen(editor)}>
          Open in {editor.name}
        </DropdownMenuItem>
      )),
    data.terminal && (
      <DropdownMenuItem key="terminal" onClick={handleOpenTerminal}>
        <SquareTerminal className="size-4" />
        Open in terminal
      </DropdownMenuItem>
    ),
    webLinks && <WebLinkItems key="web-links" links={webLinks} />,
  ].filter((section) => section !== false && section != null);
  const hasMenu = menuSections.length > 0;

  return (
    <div ref={groupRef} className="flex">
      <WithTooltip label={`Open in ${suggested.name}`}>
        <Button
          variant="ghost"
          size="xs"
          aria-label={`Open in ${suggested.name}`}
          disabled={isPending}
          onClick={() => handleOpen(suggested)}
        >
          {isPending ? <Loader2 className="size-3.5 animate-spin" /> : <SquareCode className="size-3.5" />}
          <span className="hidden @2xl:inline">Open in {suggested.name}</span>
        </Button>
      </WithTooltip>

      {hasMenu && (
        <DropdownMenu>
          <WithTooltip label="More ways to open">
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="w-4"
                  disabled={isPending}
                  aria-label="More ways to open the project"
                >
                  <ChevronDown />
                </Button>
              }
            />
          </WithTooltip>
          <DropdownMenuContent anchor={groupRef} side="top" align="end" className="w-max">
            {menuSections.map((section, index) => (
              <Fragment key={index}>
                {index > 0 && <DropdownMenuSeparator />}
                {section}
              </Fragment>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}

export default OpenInEditorButton;
