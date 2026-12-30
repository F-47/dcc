import {
  STATS_HEATMAP_WEEKS,
  type THeatmapDay,
  type THeatmapLevel,
  type TStats,
} from '@deveye/shared';
import { eachDayOfInterval } from 'date-fns/eachDayOfInterval';
import { format } from 'date-fns/format';
import { startOfWeek } from 'date-fns/startOfWeek';
import { subWeeks } from 'date-fns/subWeeks';

const DAY_KEY = 'yyyy-MM-dd';
const QUARTILES = [0.25, 0.5, 0.75];

export function toDayKey(date: Date): string {
  return format(date, DAY_KEY);
}

export function startOfCalendarWeek(date: Date): Date {
  return startOfWeek(date, { weekStartsOn: 1 });
}

export function heatmapStart(today: Date): Date {
  return subWeeks(startOfCalendarWeek(today), STATS_HEATMAP_WEEKS - 1);
}

export function buildHeatmap(commitDates: Date[], today: Date): THeatmapDay[] {
  const counts = new Map<string, number>();

  for (const date of commitDates) {
    const key = toDayKey(date);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const days = eachDayOfInterval({ start: heatmapStart(today), end: today });
  const dailyCounts = days.map((day) => counts.get(toDayKey(day)) ?? 0);
  const thresholds = quartileThresholds(dailyCounts);

  return days.map((day, index) => ({
    date: toDayKey(day),
    count: dailyCounts[index],
    level: levelFor(dailyCounts[index], thresholds),
  }));
}

export function countWeeks(
  heatmap: THeatmapDay[],
  today: Date,
): TStats['commits'] {
  const thisWeekStart = toDayKey(startOfCalendarWeek(today));
  const lastWeekStart = toDayKey(subWeeks(startOfCalendarWeek(today), 1));
  let thisWeek = 0;
  let lastWeek = 0;

  for (const { date, count } of heatmap) {
    if (date >= thisWeekStart) thisWeek += count;
    else if (date >= lastWeekStart) lastWeek += count;
  }

  return { thisWeek, lastWeek };
}

export function measureStreaks(heatmap: THeatmapDay[]): TStats['streak'] {
  let best = 0;
  let run = 0;

  for (const { count } of heatmap) {
    run = count > 0 ? run + 1 : 0;
    best = Math.max(best, run);
  }

  const days = heatmap.map(({ count }) => count);
  const todayHasNoCommits = days.at(-1) === 0;
  if (todayHasNoCommits) days.pop();

  const lastEmptyDay = days.findLastIndex((count) => count === 0);

  return { current: days.length - 1 - lastEmptyDay, best };
}

function quartileThresholds(counts: number[]): number[] {
  const active = counts.filter((count) => count > 0).sort((a, b) => a - b);

  return QUARTILES.map(
    (quartile) => active[Math.ceil(quartile * active.length) - 1] ?? 0,
  );
}

function levelFor(count: number, thresholds: number[]): THeatmapLevel {
  if (count === 0) return 0;

  const level = thresholds.filter((threshold) => count > threshold).length + 1;

  return level as THeatmapLevel;
}
