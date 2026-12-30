import { cn } from "cn";
import { FileCode2, SquareCode } from "lucide-react";
import type { ReactElement, ReactNode } from "react";
import { Link } from "react-router";
import type { TGitFile } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { describeApiError } from "@/services/api/axios";
import { useGetProjectEditors, useOpenFileInEditor } from "@/services/projects/editors";
import { toCodeUrl } from "@/utils/code-url";
import { changeLabel } from "./git-status";

const CODE_STYLES: Record<string, string> = {
  M: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
  A: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
  D: "border-red-500/30 bg-red-500/10 text-red-600 dark:text-red-400",
  R: "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400",
  C: "border-sky-500/30 bg-sky-500/10 text-sky-600 dark:text-sky-400",
  "!": "border-red-500/40 bg-red-500/15 text-red-600 dark:text-red-400",
  "?": "border-border bg-muted/50 text-muted-foreground",
};

type Props = {
  projectId: string;
  file: TGitFile;
  code: string;
  fileActions?: ReactNode;
};

function splitPath(path: string) {
  const trimmed = path.endsWith("/") ? path.slice(0, -1) : path;
  const slash = trimmed.lastIndexOf("/");

  return {
    directory: slash === -1 ? "" : path.slice(0, slash + 1),
    name: slash === -1 ? path : path.slice(slash + 1),
  };
}

function RowAction({ label, children }: { label: string; children: ReactElement }) {
  return (
    <Tooltip>
      <TooltipTrigger render={children} />
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

function ChangedFileRow({ projectId, file, code, fileActions }: Props) {
  const { data: editors } = useGetProjectEditors(projectId);
  const openFileMutation = useOpenFileInEditor(projectId);
  const editorName = editors?.editors.find(({ id }) => id === editors.suggested)?.name;
  const isDeleted = code === "D";
  const isFolder = file.path.endsWith("/");
  const canView = !isDeleted && !isFolder;
  const canOpenInEditor = Boolean(editorName) && !isDeleted;
  const { directory, name } = splitPath(file.path);
  const label = changeLabel(code);

  const handleOpen = () => {
    openFileMutation.mutate(
      { path: file.path },
      {
        onSuccess: () => {
          toast.add({
            title: `Opened ${name} in ${editorName}`,
            description: "If you don't see it, look for it in the taskbar or dock.",
            type: "success",
          });
        },
        onError: (error) => {
          toast.add({
            title: `Couldn't open ${file.path}`,
            description: describeApiError(error, `Couldn't open the file in ${editorName}`),
            type: "error",
          });
        },
      },
    );
  };
  return (
    <li className="hover:bg-muted/50 flex items-center gap-3 px-4 py-1.5 text-sm">
      <span
        title={label}
        aria-label={label}
        className={cn(
          "flex size-6 shrink-0 items-center justify-center rounded-md border font-mono text-xs font-semibold",
          CODE_STYLES[code] ?? CODE_STYLES["?"],
        )}
      >
        {code === "?" ? "U" : code}
      </span>

      <span className="min-w-0 flex-1 truncate font-mono text-xs" title={file.path}>
        {file.originalPath && <span className="text-muted-foreground">{file.originalPath} → </span>}
        <span className="text-muted-foreground">{directory}</span>
        <span className="text-foreground font-medium">{name}</span>
      </span>

      <span className="text-muted-foreground hidden shrink-0 text-xs sm:block">{label}</span>

      <span className="flex shrink-0 items-center">
        {canView && fileActions}
        {canView && (
          <RowAction label="View in DevEye">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`View ${file.path} in DevEye`}
              nativeButton={false}
              render={<Link to={toCodeUrl(projectId, file.path)} />}
            >
              <FileCode2 />
            </Button>
          </RowAction>
        )}
        {canOpenInEditor && (
          <RowAction label={`Open in ${editorName}`}>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Open ${file.path} in ${editorName}`}
              onClick={handleOpen}
              disabled={openFileMutation.isPending}
            >
              <SquareCode />
            </Button>
          </RowAction>
        )}
      </span>
    </li>
  );
}

export default ChangedFileRow;
