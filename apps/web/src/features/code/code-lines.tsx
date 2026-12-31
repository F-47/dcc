import { cn } from "cn";
import { Star } from "lucide-react";
import { useEffect, type MouseEvent } from "react";
import { useHighlightedLines } from "@/hooks/use-highlighted-lines";
import type { TLineRange } from "@/utils/code-url";

type Props = {
  text: string;
  path: string;
  selected: TLineRange | null;
  onSelectLine: (line: number, extend: boolean) => void;
  markedLines: ReadonlySet<number>;
  onToggleMark: (line: number) => void;
};

function isSelected(line: number, selected: TLineRange | null) {
  return selected !== null && line >= selected.start && line <= selected.end;
}

function CodeLines({ text, path, selected, onSelectLine, markedLines, onToggleMark }: Props) {
  const lines = useHighlightedLines(text, path);
  const firstSelected = selected?.start;

  useEffect(() => {
    if (firstSelected) document.getElementById(`L${firstSelected}`)?.scrollIntoView({ block: "nearest" });
  }, [firstSelected, path]);

  const handleLineClick = (line: number) => (event: MouseEvent) => onSelectLine(line, event.shiftKey);

  return (
    <pre className="min-w-max py-2 font-mono text-[13px] leading-5">
      {lines.map((tokens, index) => {
        const line = index + 1;
        const lineSelected = isSelected(line, selected);
        const isMarked = markedLines.has(line);
        const markLabel = isMarked
          ? "Remove bookmark"
          : lineSelected && selected && selected.start !== selected.end
            ? `Bookmark lines ${selected.start}–${selected.end}`
            : `Bookmark line ${line}`;

        return (
          <div
            key={line}
            id={`L${line}`}
            className={cn(
              "group/line flex scroll-my-16 [contain-intrinsic-size:auto_none_auto_1.25rem] [content-visibility:auto]",
              lineSelected && "bg-primary/10",
            )}
          >
            <span className="sticky left-0 flex w-6 shrink-0 items-center justify-center bg-(--card)">
              <button
                type="button"
                onClick={() => onToggleMark(line)}
                aria-label={markLabel}
                title={markLabel}
                className={cn(
                  "text-muted-foreground hover:text-amber-400 focus-visible:opacity-100",
                  isMarked ? "text-amber-400" : "opacity-0 group-hover/line:opacity-100",
                )}
              >
                <Star className={cn("size-3", isMarked && "fill-amber-400")} />
              </button>
            </span>
            <button
              type="button"
              onClick={handleLineClick(line)}
              aria-label={`Line ${line}`}
              className={cn(
                "hover:text-foreground sticky left-6 w-12 shrink-0 bg-(--card) pr-4 text-right select-none",
                lineSelected ? "text-primary" : "text-muted-foreground",
              )}
            >
              {line}
            </button>
            <code className="pr-6">
              {tokens.map((token, tokenIndex) => (
                <span
                  key={tokenIndex}
                  className="[font-weight:var(--shiki-light-font-weight)] text-(--shiki-light) [font-style:var(--shiki-light-font-style)] [text-decoration:var(--shiki-light-text-decoration)] dark:[font-weight:var(--shiki-dark-font-weight)] dark:text-(--shiki-dark) dark:[font-style:var(--shiki-dark-font-style)] dark:[text-decoration:var(--shiki-dark-text-decoration)]"
                  style={token.style}
                >
                  {token.content}
                </span>
              ))}
            </code>
          </div>
        );
      })}
    </pre>
  );
}

export default CodeLines;
