export type TLineRange = {
  start: number;
  end: number;
};

export function parseLineRange(hash: string): TLineRange | null {
  const match = /^#L(\d+)(?:-L(\d+))?$/.exec(hash);
  if (!match) return null;

  const first = Number(match[1]);
  const second = match[2] ? Number(match[2]) : first;

  return { start: Math.min(first, second), end: Math.max(first, second) };
}

export function formatLineRange({ start, end }: TLineRange): string {
  return start === end ? `#L${start}` : `#L${start}-L${end}`;
}

export function extendLineRange(range: TLineRange | null, line: number, extend: boolean): TLineRange {
  if (!extend || !range) return { start: line, end: line };

  return { start: Math.min(range.start, line), end: Math.max(range.start, line) };
}

export function toCodeUrl(projectId: string | number, path: string, range: TLineRange | null = null): string {
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");

  return `/projects/${projectId}/code/${encodedPath}${range ? formatLineRange(range) : ""}`;
}
