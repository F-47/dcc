import { cn } from "cn";
import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useBookmarkToggle } from "./use-bookmark-toggle";

type Props = {
  projectId: string;
  path: string;
  revealOnHover?: boolean;
};

function BookmarkStar({ projectId, path, revealOnHover = false }: Props) {
  const { find, toggle, noteDialog, isBusy } = useBookmarkToggle(projectId);
  const isBookmarked = Boolean(find(path, null));
  const label = isBookmarked ? "Remove bookmark" : "Bookmark this file";

  return (
    <>
      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              variant="ghost"
              size={revealOnHover ? "icon-xs" : "icon-sm"}
              aria-label={label}
              aria-pressed={isBookmarked}
              className={cn(
                revealOnHover && !isBookmarked && "opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100",
              )}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                toggle(path, null);
              }}
              disabled={isBusy}
            >
              <Star className={cn(isBookmarked && "fill-amber-400 text-amber-400")} />
            </Button>
          }
        />
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>

      {noteDialog}
    </>
  );
}

export default BookmarkStar;
