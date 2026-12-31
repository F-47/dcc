import { FileCode2, FolderOpen, Search } from "lucide-react";
import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import { useDefaultLayout } from "react-resizable-panels";
import { useParams } from "react-router";
import { Button } from "@/components/ui/button";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { toast } from "@/components/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import BookmarkStar from "@/features/bookmarks/bookmark-star";
import { useBookmarkToggle } from "@/features/bookmarks/use-bookmark-toggle";
import CodeHome from "@/features/code/code-home";
import FileView from "@/features/code/file-view";
import QuickOpen from "@/features/code/quick-open";
import TreeFolder from "@/features/code/tree-folder";
import { describeApiError } from "@/services/api/axios";
import { useOpenFileFolder } from "@/services/projects/files";

function foldersOf(path: string | null): string[] {
  if (!path) return [];

  const parts = path.split("/").slice(0, -1);

  return parts.map((_, index) => parts.slice(0, index + 1).join("/"));
}

function useQuickOpenShortcut(setOpen: (open: boolean) => void) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "p") {
        event.preventDefault();
        setOpen(true);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [setOpen]);
}

function OpenFolderButton({ projectId, path }: { projectId: string; path: string }) {
  const openFolderMutation = useOpenFileFolder(projectId);

  const openFolder = () =>
    openFolderMutation.mutate(path, {
      onError: (error) =>
        toast.add({
          title: "Couldn't open the folder",
          description: describeApiError(error, "Something went wrong"),
          type: "error",
        }),
    });

  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Open containing folder"
            onClick={openFolder}
            disabled={openFolderMutation.isPending}
          >
            <FolderOpen />
          </Button>
        }
      />
      <TooltipContent>Open containing folder</TooltipContent>
    </Tooltip>
  );
}

function FilePath({ path, actions }: { path: string; actions: ReactNode }) {
  const parts = path.split("/");

  return (
    <div className="flex items-center gap-2 border-b py-1 pr-2 pl-4">
      <p className="text-muted-foreground min-w-0 flex-1 truncate font-mono text-xs">
        {parts.map((part, index) => (
          <Fragment key={index}>
            {index > 0 && <span className="px-1">/</span>}
            <span className={index === parts.length - 1 ? "text-foreground font-medium" : undefined}>{part}</span>
          </Fragment>
        ))}
      </p>
      {actions}
    </div>
  );
}

function CodePage() {
  const { projectId = "", "*": splat = "" } = useParams();
  const path = splat || null;

  const { bookmarks, toggle: toggleBookmark, noteDialog } = useBookmarkToggle(projectId);
  const bookmarkedPaths = useMemo(() => [...new Set(bookmarks.map((bookmark) => bookmark.path))], [bookmarks]);
  const markedLines = useMemo(
    () =>
      new Set(
        bookmarks.flatMap((bookmark) => (bookmark.path === path && bookmark.startLine ? [bookmark.startLine] : [])),
      ),
    [bookmarks, path],
  );

  const [isQuickOpenOpen, setQuickOpenOpen] = useState(false);
  const [expanded, setExpanded] = useState(() => new Set(foldersOf(path)));
  const [revealedPath, setRevealedPath] = useState(path);
  const { defaultLayout, onLayoutChanged } = useDefaultLayout({ id: "code-viewer", storage: localStorage });

  if (path !== revealedPath) {
    setRevealedPath(path);
    setExpanded((current) => new Set([...current, ...foldersOf(path)]));
  }

  useQuickOpenShortcut(setQuickOpenOpen);

  const toggleFolder = (dir: string) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (!next.delete(dir)) next.add(dir);
      return next;
    });

  return (
    <div className="-m-4 space-y-3">
      <div className="flex items-center justify-between gap-4">
        <h1 className="flex items-center gap-2 text-lg font-semibold">
          <FileCode2 className="text-primary size-5" />
          Code
        </h1>
        <Button variant="outline" size="sm" onClick={() => setQuickOpenOpen(true)}>
          <Search />
          Go to file
          <kbd className="bg-muted text-muted-foreground rounded px-1.5 font-mono text-xs">Ctrl+P</kbd>
        </Button>
      </div>

      <div className="bg-card h-[calc(100dvh-5rem-var(--header-height)-var(--breadcrumb-height)-var(--status-bar-height))] min-h-96 overflow-hidden rounded-xl border">
        <ResizablePanelGroup orientation="horizontal" defaultLayout={defaultLayout} onLayoutChanged={onLayoutChanged}>
          <ResizablePanel id="tree" defaultSize="25" minSize={180} maxSize="50">
            <nav aria-label="Files" className="h-full overflow-auto p-2">
              <TreeFolder
                projectId={projectId}
                dir=""
                depth={0}
                expanded={expanded}
                activePath={path}
                fileAction={(filePath) => <BookmarkStar projectId={projectId} path={filePath} revealOnHover />}
                onToggle={toggleFolder}
              />
            </nav>
          </ResizablePanel>
          <ResizableHandle withHandle />
          <ResizablePanel id="file">
            <div className="flex h-full flex-col">
              {path && (
                <FilePath
                  path={path}
                  actions={
                    <>
                      <OpenFolderButton projectId={projectId} path={path} />
                      <BookmarkStar projectId={projectId} path={path} />
                    </>
                  }
                />
              )}
              <div className="min-h-0 flex-1 overflow-auto">
                {path ? (
                  <FileView
                    key={path}
                    projectId={projectId}
                    path={path}
                    markedLines={markedLines}
                    onMarkLines={(range) => toggleBookmark(path, range)}
                  />
                ) : (
                  <CodeHome />
                )}
              </div>
            </div>
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>

      <QuickOpen
        projectId={projectId}
        pinnedPaths={bookmarkedPaths}
        open={isQuickOpenOpen}
        onOpenChange={setQuickOpenOpen}
      />
      {noteDialog}
    </div>
  );
}

export default CodePage;
