import { z } from "zod";

export const STATS_HEATMAP_WEEKS = 12;
export const STATS_LIST_LIMIT = 5;

export const statsQuerySchema = z.object({
  fresh: z.stringbool().default(false),
});

export type TStatsQuery = z.infer<typeof statsQuerySchema>;

export type THeatmapLevel = 0 | 1 | 2 | 3 | 4;

export type THeatmapDay = {
  date: string;
  count: number;
  level: THeatmapLevel;
};

export type TUnsavedProject = {
  projectId: number;
  name: string;
  changedFiles: number;
  unpushedCommits: number;
};

export type TOverdueTodo = {
  id: number;
  projectId: number;
  projectName: string;
  title: string;
  dueDate: string;
};

export type TLanguageCount = {
  language: string;
  count: number;
};

export type TLimitedList<T> = {
  items: T[];
  total: number;
};

export type TStats = {
  generatedAt: string;
  skippedProjects: number;
  heatmap: THeatmapDay[];
  commits: { thisWeek: number; lastWeek: number };
  streak: { current: number; best: number };
  unsaved: TLimitedList<TUnsavedProject>;
  todos: { doneThisWeek: number; overdue: TLimitedList<TOverdueTodo> };
  languages: TLanguageCount[];
};
