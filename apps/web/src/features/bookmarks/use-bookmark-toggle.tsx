import { useState } from "react";
import type { TBookmark } from "@deveye/shared";
import { toast } from "@/components/ui/toast";
import { describeApiError } from "@/services/api/axios";
import { useCreateBookmark, useDeleteBookmark, useGetProjectBookmarks, useUpdateBookmark } from "@/services/bookmarks";
import type { TLineRange } from "@/utils/code-url";
import BookmarkNoteDialog from "./bookmark-note-dialog";
import { bookmarkRange, describeLines, isSameTarget } from "./bookmark-url";

function showError(title: string, error: unknown) {
  toast.add({ title, description: describeApiError(error, "Please try again."), type: "error" });
}

function describeBookmark(path: string, range: TLineRange | null) {
  const lines = describeLines(range);
  return lines ? `${path} · ${lines}` : path;
}

export function useBookmarkToggle(projectId: string) {
  const bookmarksQuery = useGetProjectBookmarks(projectId);
  const createMutation = useCreateBookmark(projectId);
  const deleteMutation = useDeleteBookmark();
  const updateMutation = useUpdateBookmark();
  const [noteFor, setNoteFor] = useState<TBookmark | null>(null);

  const bookmarks = bookmarksQuery.data ?? [];
  const find = (path: string, range: TLineRange | null) =>
    bookmarks.find((bookmark) => isSameTarget(bookmark, path, range));

  const add = (path: string, range: TLineRange | null, note: string | null = null) =>
    createMutation.mutate(
      { path, startLine: range?.start, endLine: range?.end, note },
      {
        onSuccess: (created) =>
          toast.add({
            title: "Bookmarked",
            description: describeBookmark(path, range),
            actionProps: { children: "Add note", onClick: () => setNoteFor(created) },
          }),
        onError: (error) => showError("Couldn't add the bookmark", error),
      },
    );

  const remove = (bookmark: TBookmark) =>
    deleteMutation.mutate(bookmark, {
      onSuccess: () =>
        toast.add({
          title: "Bookmark removed",
          description: describeBookmark(bookmark.path, bookmarkRange(bookmark)),
          actionProps: { children: "Undo", onClick: () => add(bookmark.path, bookmarkRange(bookmark), bookmark.note) },
        }),
      onError: (error) => showError("Couldn't remove the bookmark", error),
    });

  const toggle = (path: string, range: TLineRange | null) => {
    const existing =
      find(path, range) ?? bookmarks.find((bookmark) => bookmark.path === path && bookmark.startLine === range?.start);
    if (existing) remove(existing);
    else add(path, range);
  };

  const noteDialog = noteFor && (
    <BookmarkNoteDialog
      key={noteFor.id}
      title="Add a note"
      path={noteFor.path}
      range={bookmarkRange(noteFor)}
      initialNote={noteFor.note}
      saveLabel="Save"
      isBusy={updateMutation.isPending}
      onSave={(note) =>
        updateMutation.mutate(
          { bookmark: noteFor, note },
          { onSuccess: () => setNoteFor(null), onError: (error) => showError("Couldn't save the note", error) },
        )
      }
      onOpenChange={(open) => !open && setNoteFor(null)}
    />
  );

  return {
    bookmarks,
    find,
    toggle,
    noteDialog,
    isBusy: bookmarksQuery.isPending || createMutation.isPending || deleteMutation.isPending,
  };
}
