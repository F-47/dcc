import { Autocomplete } from "@base-ui/react/autocomplete";
import fuzzysort from "fuzzysort";
import { Star } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useGetFilePaths } from "@/services/projects/files";
import { toCodeUrl } from "@/utils/code-url";

type Props = {
  projectId: string;
  pinnedPaths: string[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const RESULT_LIMIT = 50;

function QuickOpen({ projectId, pinnedPaths, open, onOpenChange }: Props) {
  const [query, setQuery] = useState("");
  const pathsQuery = useGetFilePaths(projectId, open);

  const pinned = useMemo(() => new Set(pinnedPaths), [pinnedPaths]);

  const results = useMemo(() => {
    const paths = pathsQuery.data?.paths ?? [];
    if (!query) {
      const ordered = [...pinnedPaths, ...paths.filter((path) => !pinned.has(path))];

      return ordered.slice(0, RESULT_LIMIT).map((path) => ({ path, label: path }));
    }

    return fuzzysort.go(query, paths, { limit: RESULT_LIMIT }).map((result) => ({
      path: result.target,
      label: result.highlight((match, index) => <mark key={index}>{match}</mark>),
    }));
  }, [pathsQuery.data, pinned, pinnedPaths, query]);

  const labels = new Map(results.map(({ path, label }) => [path, label]));

  const close = (nextOpen: boolean) => {
    if (!nextOpen) setQuery("");
    onOpenChange(nextOpen);
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent showCloseButton={false} className="top-24 translate-y-0 gap-0 p-0 sm:max-w-xl">
        <DialogTitle className="sr-only">Go to file</DialogTitle>
        <Autocomplete.Root
          inline
          open
          items={pathsQuery.data?.paths ?? []}
          filteredItems={results.map(({ path }) => path)}
          value={query}
          autoHighlight="always"
          onValueChange={setQuery}
        >
          <Autocomplete.Input
            autoFocus
            placeholder={pathsQuery.isPending ? "Loading files…" : "Go to file…"}
            className="placeholder:text-muted-foreground w-full border-b bg-transparent px-4 py-3 text-sm outline-none"
          />
          <Autocomplete.List className="max-h-80 overflow-y-auto p-1 empty:p-0">
            {(path: string) => (
              <Autocomplete.Item
                key={path}
                value={path}
                render={<Link to={toCodeUrl(projectId, path)} onClick={() => close(false)} />}
                className="data-highlighted:bg-accent [&_mark]:text-primary block cursor-pointer truncate rounded-md px-3 py-1.5 font-mono text-xs [&_mark]:bg-transparent [&_mark]:font-semibold"
              >
                {pinned.has(path) && (
                  <Star
                    className="mr-1.5 inline size-3 fill-amber-400 align-[-1px] text-amber-400"
                    aria-label="Bookmarked"
                  />
                )}
                {labels.get(path) ?? path}
              </Autocomplete.Item>
            )}
          </Autocomplete.List>
          <Autocomplete.Empty className="text-muted-foreground px-4 py-6 text-center text-sm empty:p-0">
            {pathsQuery.isError ? "Couldn't load the file list." : "No matching files."}
          </Autocomplete.Empty>
        </Autocomplete.Root>
      </DialogContent>
    </Dialog>
  );
}

export default QuickOpen;
