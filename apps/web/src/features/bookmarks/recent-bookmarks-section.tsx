import { Star } from "lucide-react";
import { useState } from "react";
import SectionError from "@/components/states/section-error";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useGetRecentBookmarks } from "@/services/bookmarks";
import BookmarkList from "./bookmark-list";

const RECENT_LIMIT = 5;
const ALL_LIMIT = 50;

function RecentBookmarksSection() {
  const [showAll, setShowAll] = useState(false);
  const { data, isPending, isError, error, refetch } = useGetRecentBookmarks(showAll ? ALL_LIMIT : RECENT_LIMIT);
  const hiddenCount = data ? data.total - data.items.length : 0;

  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold">Bookmarks</h2>
        <p className="text-muted-foreground text-sm">Files and lines you marked to come back to.</p>
      </div>

      {isPending ? (
        <Skeleton className="h-28 rounded-xl" />
      ) : isError ? (
        <SectionError error={error} fallback="Couldn't load your bookmarks." onRetry={() => refetch()} />
      ) : data.items.length === 0 ? (
        <p className="text-muted-foreground flex items-center gap-2 rounded-xl border border-dashed p-4 text-sm">
          <Star className="size-4" />
          Star a file or a few lines in a project's Code tab to pin it here.
        </p>
      ) : (
        <div className="space-y-2">
          <BookmarkList bookmarks={data.items} showProject />
          {hiddenCount > 0 && !showAll && (
            <Button variant="ghost" size="sm" onClick={() => setShowAll(true)}>
              Show {hiddenCount} more
            </Button>
          )}
          {showAll && (
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => setShowAll(false)}>
                Show fewer
              </Button>
              {hiddenCount > 0 && (
                <span className="text-muted-foreground text-xs">
                  Showing the {data.items.length} most recent of {data.total}
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

export default RecentBookmarksSection;
