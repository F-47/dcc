import { useEffect, useMemo, useState } from "react";
import { detectLanguage, highlightLines, splitPlainLines, type TCodeToken } from "@/utils/highlighter";

const HIGHLIGHT_MAX_CHARS = 200_000;
const HIGHLIGHT_MAX_LINES = 5_000;

export function useHighlightedLines(text: string, path: string): TCodeToken[][] {
  const plainLines = useMemo(() => splitPlainLines(text), [text]);
  const [highlighted, setHighlighted] = useState<{ text: string; lines: TCodeToken[][] } | null>(null);

  const language = detectLanguage(path);
  const canHighlight =
    language !== null && text.length <= HIGHLIGHT_MAX_CHARS && plainLines.length <= HIGHLIGHT_MAX_LINES;

  useEffect(() => {
    if (!canHighlight || !language) return;

    let cancelled = false;

    highlightLines(text, language)
      .then((lines) => {
        if (!cancelled) setHighlighted({ text, lines });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [text, language, canHighlight]);

  return highlighted?.text === text ? highlighted.lines : plainLines;
}
