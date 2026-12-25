import { cn } from "cn";
import { ChevronRight, Folder, FolderOpen } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { Skeleton } from "@/components/ui/skeleton";
import { describeApiError } from "@/services/api/axios";
import { useGetFolder, usePrefetchFolder } from "@/services/projects/files";
import { toCodeUrl } from "@/utils/code-url";
import FileIcon from "./file-icon";

type Props = {
  projectId: string;
  dir: string;
  depth: number;
  expanded: Set<string>;
  activePath: string | null;
  fileAction: (path: string) => ReactNode;
  onToggle: (dir: string) => void;
};

const INDENT_REM = 0.75;
const ROW_CLASS =
  "hover:bg-accent/60 flex w-full items-center gap-1.5 rounded-sm py-1 pr-2 text-left text-sm whitespace-nowrap";

function TreeFolder({ projectId, dir, depth, expanded, activePath, fileAction, onToggle }: Props) {
  const folderQuery = useGetFolder(projectId, dir);
  const prefetchFolder = usePrefetchFolder(projectId);
  const indent = { paddingLeft: `${0.5 + depth * INDENT_REM}rem` };

  if (folderQuery.isPending) return <Skeleton className="mx-2 my-1 h-5" style={indent} />;

  if (folderQuery.isError) {
    return (
      <p className="text-destructive px-2 py-1 text-xs" style={indent}>
        {describeApiError(folderQuery.error, "Couldn't load this folder.")}
      </p>
    );
  }

  return (
    <ul>
      {folderQuery.data.map((entry) => {
        if (entry.type === "file") {
          return (
            <li key={entry.path} className="group/row relative">
              <Link
                to={toCodeUrl(projectId, entry.path)}
                style={indent}
                className={cn(ROW_CLASS, "pr-8", entry.path === activePath && "bg-accent text-foreground font-medium")}
                aria-current={entry.path === activePath ? "page" : undefined}
              >
                <span className="size-4 shrink-0" />
                <FileIcon name={entry.name} />
                <span className="min-w-0 truncate" title={entry.name}>
                  {entry.name}
                </span>
              </Link>
              <span className="absolute inset-y-0 right-1 flex items-center">{fileAction(entry.path)}</span>
            </li>
          );
        }

        const isOpen = expanded.has(entry.path);
        const FolderIcon = isOpen ? FolderOpen : Folder;

        return (
          <li key={entry.path}>
            <button
              type="button"
              onClick={() => onToggle(entry.path)}
              onPointerEnter={() => prefetchFolder(entry.path)}
              onFocus={() => prefetchFolder(entry.path)}
              aria-expanded={isOpen}
              style={indent}
              className={ROW_CLASS}
            >
              <ChevronRight className={cn("size-4 shrink-0 transition-transform", isOpen && "rotate-90")} />
              <FolderIcon className="text-primary/70 size-4 shrink-0" />
              <span className="min-w-0 truncate" title={entry.name}>
                {entry.name}
              </span>
            </button>
            {isOpen && (
              <TreeFolder
                projectId={projectId}
                dir={entry.path}
                depth={depth + 1}
                expanded={expanded}
                activePath={activePath}
                fileAction={fileAction}
                onToggle={onToggle}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default TreeFolder;
