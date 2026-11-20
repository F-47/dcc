import { cn } from "cn";
import type { TGitFile } from "@dcc/shared";
import { changeLabel } from "@/utils/git-status";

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

function ChangedFileRow({ file, code }: Props) {
  const { directory, name } = splitPath(file.path);
  const label = changeLabel(code);

  return (
    <li className="flex items-center gap-3 px-4 py-2.5 text-sm">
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
    </li>
  );
}

export default ChangedFileRow;
