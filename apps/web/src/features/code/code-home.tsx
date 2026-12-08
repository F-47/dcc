import { FileCode2, Star } from "lucide-react";

function CodeHome() {
  return (
    <div className="text-muted-foreground flex h-full flex-col items-center justify-center gap-4 p-6 text-center text-sm">
      <FileCode2 className="text-primary/60 size-10" />
      <div className="space-y-1">
        <p className="text-foreground font-medium">Click a file on the left to open it</p>
        <p>
          or press <kbd className="bg-muted rounded px-1.5 py-0.5 font-mono text-xs">Ctrl+P</kbd> to search by name.
        </p>
      </div>
      <p className="flex max-w-sm items-start gap-2 rounded-lg border border-dashed p-3 text-left text-xs">
        <Star className="mt-0.5 size-3.5 shrink-0 fill-amber-400 text-amber-400" />
        <span>
          Hover a file or a line and click its star to bookmark it. To bookmark several lines, click a line number,
          shift-click another, then star any line in the selection. Bookmarks show on the dashboard and at the top of
          Ctrl+P.
        </span>
      </p>
    </div>
  );
}

export default CodeHome;
