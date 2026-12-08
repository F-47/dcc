import { useGetProjectBookmarks } from "@/services/bookmarks";
import BookmarkList from "./bookmark-list";

type Props = {
  projectId: string;
};

function ProjectBookmarksSection({ projectId }: Props) {
  const { data: bookmarks = [] } = useGetProjectBookmarks(projectId);

  if (bookmarks.length === 0) return null;

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-foreground text-lg font-semibold">Bookmarks</h2>
        <p className="text-muted-foreground text-sm">Files and lines you marked in this project.</p>
      </div>
      <BookmarkList bookmarks={bookmarks} />
    </section>
  );
}

export default ProjectBookmarksSection;
