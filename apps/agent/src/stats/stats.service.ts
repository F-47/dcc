import {
  STATS_LIST_LIMIT,
  type TLanguageCount,
  type TLimitedList,
  type TStats,
  type TUnsavedProject,
} from '@deveye/shared';
import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  RepositoryActivityReader,
  type TAuthoredCommit,
} from './repository-activity.js';
import { settleWithLimit } from './settle-with-limit.js';
import {
  buildHeatmap,
  countWeeks,
  heatmapStart,
  measureStreaks,
  startOfCalendarWeek,
  toDayKey,
} from './stats.calendar.js';

const CACHE_MS = 5 * 60 * 1000;
const PARALLEL_REPOSITORIES = 4;
const OTHER_LANGUAGES = 'Other';

type TStatsProject = {
  id: number;
  name: string;
  path: string;
  metadata: { language: string | null } | null;
  packages: { language: string | null }[];
};

type TGitSummary = {
  commits: TAuthoredCommit[];
  unsaved: TUnsavedProject[];
  skippedProjects: number;
};

@Injectable()
export class StatsService {
  private readonly logger = new Logger(StatsService.name);
  private cached: { stats: TStats; expiresAt: number } | null = null;
  private pending: Promise<TStats> | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly repositories: RepositoryActivityReader,
  ) {}

  get(fresh: boolean): Promise<TStats> {
    if (!fresh && this.cached && this.cached.expiresAt > Date.now()) {
      return Promise.resolve(this.cached.stats);
    }

    this.pending ??= this.compute()
      .then((stats) => {
        this.cached = { stats, expiresAt: Date.now() + CACHE_MS };
        return stats;
      })
      .finally(() => {
        this.pending = null;
      });

    return this.pending;
  }

  private async compute(): Promise<TStats> {
    const today = new Date();
    const projects = await this.prisma.project.findMany({
      select: {
        id: true,
        name: true,
        path: true,
        metadata: { select: { language: true } },
        packages: { select: { language: true } },
      },
      orderBy: { name: 'asc' },
    });

    const [git, todos] = await Promise.all([
      this.summarizeGit(projects, today),
      this.summarizeTodos(today),
    ]);

    const heatmap = buildHeatmap(
      git.commits.map(({ date }) => date),
      today,
    );

    return {
      generatedAt: today.toISOString(),
      skippedProjects: git.skippedProjects,
      heatmap,
      commits: countWeeks(heatmap, today),
      streak: measureStreaks(heatmap),
      unsaved: limitList(git.unsaved),
      todos,
      languages: countLanguages(projects),
    };
  }

  private async summarizeGit(
    projects: TStatsProject[],
    today: Date,
  ): Promise<TGitSummary> {
    const since = heatmapStart(today);
    const [emails, results] = await Promise.all([
      this.findOwnEmails(),
      settleWithLimit(projects, PARALLEL_REPOSITORIES, ({ path }) =>
        this.repositories.read(path, since),
      ),
    ]);

    const commits = new Map<string, TAuthoredCommit>();
    const unsaved: TUnsavedProject[] = [];
    let skippedProjects = 0;

    results.forEach((result, index) => {
      const project = projects[index];

      if (result.status === 'rejected') {
        skippedProjects++;
        this.logger.warn(
          `Stats skipped "${project.name}": ${describeError(result.reason)}`,
        );
        return;
      }

      if (!result.value) return;

      const { changedFiles, unpushedCommits } = result.value;

      for (const commit of result.value.commits) {
        if (emails.has(commit.authorEmail.toLowerCase())) {
          commits.set(commit.hash, commit);
        }
      }

      if (changedFiles > 0 || unpushedCommits > 0) {
        unsaved.push({
          projectId: project.id,
          name: project.name,
          changedFiles,
          unpushedCommits,
        });
      }
    });

    unsaved.sort(
      (a, b) =>
        b.changedFiles +
        b.unpushedCommits -
        (a.changedFiles + a.unpushedCommits),
    );

    return { commits: [...commits.values()], unsaved, skippedProjects };
  }

  private async findOwnEmails(): Promise<Set<string>> {
    const [accounts, globalEmail] = await Promise.all([
      this.prisma.gitAccount.findMany({
        where: { email: { not: null } },
        select: { email: true },
      }),
      this.repositories.readGlobalEmail(),
    ]);

    const emails = [...accounts.map(({ email }) => email), globalEmail];

    return new Set(
      emails.flatMap((email) => (email ? [email.toLowerCase()] : [])),
    );
  }

  // Due dates are calendar days stored in UTC, the same rule the Todos page uses for "overdue".
  private async summarizeTodos(today: Date): Promise<TStats['todos']> {
    const overdueWhere = {
      isCompleted: false,
      dueDate: { lt: new Date(`${toDayKey(today)}T00:00:00.000Z`) },
    };

    const [doneThisWeek, overdueTotal, overdue] =
      await this.prisma.$transaction([
        this.prisma.projectTodo.count({
          where: {
            isCompleted: true,
            completedAt: { gte: startOfCalendarWeek(today) },
          },
        }),
        this.prisma.projectTodo.count({ where: overdueWhere }),
        this.prisma.projectTodo.findMany({
          where: overdueWhere,
          orderBy: { dueDate: 'asc' },
          take: STATS_LIST_LIMIT,
          select: {
            id: true,
            projectId: true,
            title: true,
            dueDate: true,
            project: { select: { name: true } },
          },
        }),
      ]);

    return {
      doneThisWeek,
      overdue: {
        total: overdueTotal,
        items: overdue.map(({ project, dueDate, ...todo }) => ({
          ...todo,
          projectName: project.name,
          dueDate: dueDate!.toISOString(),
        })),
      },
    };
  }
}

function limitList<T>(items: T[]): TLimitedList<T> {
  return { items: items.slice(0, STATS_LIST_LIMIT), total: items.length };
}

function countLanguages(projects: TStatsProject[]): TLanguageCount[] {
  const counts = new Map<string, number>();

  for (const project of projects) {
    for (const language of projectLanguages(project)) {
      counts.set(language, (counts.get(language) ?? 0) + 1);
    }
  }

  const sorted = [...counts]
    .map(([language, count]) => ({ language, count }))
    .sort((a, b) => b.count - a.count || a.language.localeCompare(b.language));

  const top = sorted.slice(0, STATS_LIST_LIMIT);
  const otherCount = sorted
    .slice(STATS_LIST_LIMIT)
    .reduce((sum, { count }) => sum + count, 0);

  return otherCount > 0
    ? [...top, { language: OTHER_LANGUAGES, count: otherCount }]
    : top;
}

function projectLanguages(project: TStatsProject): string[] {
  const own = splitLanguages(project.metadata?.language);
  if (own.length > 0) return own;

  const fromPackages = project.packages.flatMap(({ language }) =>
    splitLanguages(language),
  );

  return [...new Set(fromPackages)];
}

function splitLanguages(languages: string | null | undefined): string[] {
  return languages ? languages.split(', ') : [];
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
