import { cn } from "cn";
import { SquareCode } from "lucide-react";
import type { TGitFile } from "@dcc/shared";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/axios";
import { useGetProjectEditors, useOpenFileInEditor } from "@/services/editors";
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
};

function splitPath(path: string) {
  const trimmed = path.endsWith("/") ? path.slice(0, -1) : path;
  const slash = trimmed.lastIndexOf("/");

  return {
    directory: slash === -1 ? "" : path.slice(0, slash + 1),
    name: slash === -1 ? path : path.slice(slash + 1),
  };
}

function ChangedFileRow({ projectId, file, code }: Props) {
  const { data: editors } = useGetProjectEditors(projectId);
  const openFileMutation = useOpenFileInEditor(projectId);
  const editorName = editors?.editors.find(({ id }) => id === editors.suggested)?.name;
  const canOpen = Boolean(editorName) && code !== "D" && !file.path.endsWith("/");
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
  const fileContent = (
    <>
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
        <span className="text-foreground font-medium group-hover:underline group-focus-visible:underline">{name}</span>
      </span>
    </>
  );

  if (!canOpen) {
    return (
      <li className="flex items-center gap-3 px-4 py-2.5 text-sm">
        {fileContent}
        <span className="text-muted-foreground hidden shrink-0 text-xs sm:block">{label}</span>
      </li>
    );
  }

  return (
    <li>
      <button
        type="button"
        className="group hover:bg-muted/50 focus-visible:bg-muted/50 flex w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left text-sm outline-none"
        aria-label={`Open ${file.path} in ${editorName} (${label})`}
        onClick={handleOpen}
      >
        {fileContent}

        <span className="text-muted-foreground hidden shrink-0 text-xs group-hover:hidden group-focus-visible:hidden sm:block">
          {label}
        </span>
        <span className="text-foreground hidden shrink-0 text-xs font-medium group-hover:block group-focus-visible:block">
          Open in {editorName}
        </span>
        <SquareCode className="text-muted-foreground group-hover:text-foreground group-focus-visible:text-foreground size-4 shrink-0" />
      </button>
    </li>
  );
}

export default ChangedFileRow;
