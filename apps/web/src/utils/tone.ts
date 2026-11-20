// Static class strings so Tailwind can see them.

// Identity tones from the violet family (chart tokens). Used for icon tiles, never for text or buttons.
export const TONES = [
  "bg-chart-1/15 text-chart-1 border-chart-1/25",
  "bg-chart-2/15 text-chart-2 border-chart-2/25",
  "bg-chart-3/15 text-chart-3 border-chart-3/25",
  "bg-chart-4/15 text-chart-4 border-chart-4/25",
  "bg-chart-5/15 text-chart-5 border-chart-5/25",
] as const;

// Only for real machine/data state (clean, dirty, overdue...), never decorative.
export const STATE_TONES = {
  success: "bg-success/15 text-success border-success/25",
  warning: "bg-warning/15 text-warning border-warning/25",
  destructive: "bg-destructive/15 text-destructive border-destructive/25",
  neutral: "bg-muted/50 text-muted-foreground border-border",
} as const;

export function getProjectTone(projectId: number) {
  return TONES[Math.abs(projectId) % TONES.length];
}
