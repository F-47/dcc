import type { TBookmark } from "@deveye/shared";
import { toCodeUrl, type TLineRange } from "@/utils/code-url";

export function bookmarkRange({ startLine, endLine }: Pick<TBookmark, "startLine" | "endLine">): TLineRange | null {
  return startLine && endLine ? { start: startLine, end: endLine } : null;
}

export function bookmarkUrl(bookmark: TBookmark): string {
  return toCodeUrl(bookmark.projectId, bookmark.path, bookmarkRange(bookmark));
}

export function describeLines(range: TLineRange | null): string | null {
  if (!range) return null;

  return range.start === range.end ? `line ${range.start}` : `lines ${range.start}–${range.end}`;
}

export function isSameTarget(bookmark: TBookmark, path: string, range: TLineRange | null): boolean {
  const bookmarkLines = bookmarkRange(bookmark);

  return bookmark.path === path && bookmarkLines?.start === range?.start && bookmarkLines?.end === range?.end;
}
