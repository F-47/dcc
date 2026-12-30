import { FileWarning, Pencil, Star, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import type { TBookmark } from "@deveye/shared";
import { Button } from "@/components/ui/button";
import { useDeleteBookmark, useUpdateBookmark } from "@/services/bookmarks";
import BookmarkNoteDialog from "./bookmark-note-dialog";
import { bookmarkRange, bookmarkUrl, describeLines } from "./bookmark-url";

type Props = {
  bookmarks: TBookmark[];
  showProject?: boolean;
};

function describeTarget(bookmark: TBookmark, showProject: boolean) {
  const parts = [showProject && bookmark.projectName, bookmark.path, describeLines(bookmarkRange(bookmark))];

  return parts.filter(Boolean).join(" · ");
}

function BookmarkList({ bookmarks, showProject = false }: Props) {
  const [editing, setEditing] = useState<TBookmark | null>(null);
  const deleteMutation = useDeleteBookmark();
  const updateMutation = useUpdateBookmark();
  const close = () => setEditing(null);

  return (
    <>
      <ul className="bg-card divide-border divide-y overflow-hidden rounded-xl border">
        {bookmarks.map((bookmark) => {
          const fileName = bookmark.path.split("/").at(-1);
          const target = describeTarget(bookmark, showProject);

          return (
            <li key={bookmark.id} className="flex items-center gap-3 px-4 py-2.5">
              {bookmark.isMissing ? (
                <FileWarning className="text-destructive size-4 shrink-0" aria-label="File not found" />
              ) : (
                <Star className="size-4 shrink-0 fill-amber-400 text-amber-400" aria-hidden />
              )}

              <div className="min-w-0 flex-1">
                {bookmark.isMissing ? (
                  <p className="truncate text-sm font-medium">
                    {fileName} <span className="text-destructive text-xs font-normal">· file not found</span>
                  </p>
                ) : (
                  <Link to={bookmarkUrl(bookmark)} className="block truncate text-sm font-medium hover:underline">
                    {bookmark.note ?? fileName}
                  </Link>
                )}
                <p className="text-muted-foreground truncate font-mono text-xs" title={target}>
                  {target}
                </p>
              </div>

              {bookmark.isMissing ? (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove bookmark for ${bookmark.path}`}
                  onClick={() => deleteMutation.mutate(bookmark)}
                  disabled={deleteMutation.isPending}
                >
                  <Trash2 />
                </Button>
              ) : (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Edit bookmark for ${bookmark.path}`}
                  onClick={() => setEditing(bookmark)}
                >
                  <Pencil />
                </Button>
              )}
            </li>
          );
        })}
      </ul>

      {editing && (
        <BookmarkNoteDialog
          key={editing.id}
          title="Edit bookmark"
          path={editing.path}
          range={bookmarkRange(editing)}
          initialNote={editing.note}
          saveLabel="Save"
          isBusy={updateMutation.isPending || deleteMutation.isPending}
          onSave={(note) => updateMutation.mutate({ bookmark: editing, note }, { onSuccess: close })}
          onRemove={() => deleteMutation.mutate(editing, { onSuccess: close })}
          onOpenChange={(open) => !open && close()}
        />
      )}
    </>
  );
}

export default BookmarkList;
