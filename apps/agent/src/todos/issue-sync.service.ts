import type {
  TIssueSyncResult,
  TSetTodoCompletionPayload,
  TUpdateTodoPayload,
} from '@deveye/shared';
import { BadGatewayException, Injectable, Logger } from '@nestjs/common';
import type { ProjectTodo } from '../../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import {
  findSignedInCli,
  issueKey,
  parseIssueUrl,
  type TRemoteIssue,
} from './issue-clis.js';
import {
  findShortenedText,
  omitFields,
  pickChanges,
  toIssueFields,
  toTodoFields,
  type TTodoFields,
} from './issue-fields.js';
import { TodoIssuesService } from './todo-issues.service.js';
import { TodosService } from './todos.service.js';

type TTodoChanges = Partial<TTodoFields>;

@Injectable()
export class IssueSyncService {
  private readonly logger = new Logger(IssueSyncService.name);
  private readonly running = new Map<number, Promise<TIssueSyncResult>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly todosService: TodosService,
    private readonly todoIssuesService: TodoIssuesService,
  ) {}

  async update(
    projectId: number,
    todoId: number,
    {
      dueDate,
      ...data
    }: TUpdateTodoPayload & Partial<TSetTodoCompletionPayload>,
  ) {
    const todo = await this.todosService.findOne(projectId, todoId);
    const changes = pickChanges(todo, {
      ...data,
      ...(dueDate !== undefined && {
        dueDate: dueDate ? new Date(dueDate) : null,
      }),
    });

    // The issue goes first, so a sync running meanwhile never sees a newer todo with an older issue.
    const sent = todo.issueUrl
      ? await this.send(todo, todo.issueUrl, changes)
      : { changes, isPending: false, warning: null };

    const saved = await this.prisma.projectTodo.update({
      where: { id: todoId, projectId },
      data: {
        ...withCompletedAt(sent.changes),
        issueSyncPending: sent.isPending,
      },
    });

    return { ...saved, issueWarning: sent.warning };
  }

  async remove(projectId: number, todoId: number, closeIssue: boolean) {
    const { issueUrl } = await this.todosService.findOne(projectId, todoId);

    if (issueUrl && closeIssue) await this.closeIssue(issueUrl);

    const [removed] = await this.prisma.$transaction([
      this.prisma.projectTodo.delete({ where: { id: todoId, projectId } }),
      ...(issueUrl
        ? [
            this.prisma.dismissedIssue.upsert({
              where: { projectId_url: { projectId, url: issueUrl } },
              create: { projectId, url: issueUrl },
              update: {},
            }),
          ]
        : []),
    ]);

    return removed;
  }

  private async closeIssue(issueUrl: string): Promise<void> {
    try {
      const { cli, ref } = await findIssue(issueUrl);
      const { isClosed } = await cli.get(ref);

      if (!isClosed) await cli.update(ref, { isClosed: true });
    } catch (error) {
      this.logger.warn("Couldn't close a deleted todo's issue", error);

      throw new BadGatewayException(
        "Its issue couldn't be closed, so the todo wasn't removed. Try again, or untick closing the issue.",
      );
    }
  }

  sync(projectId: number): Promise<TIssueSyncResult> {
    const running =
      this.running.get(projectId) ??
      this.runSync(projectId).finally(() => this.running.delete(projectId));

    this.running.set(projectId, running);

    return running;
  }

  private async runSync(projectId: number): Promise<TIssueSyncResult> {
    const { cli, host, repository } =
      await this.todoIssuesService.findRepository(projectId);
    const startedAt = new Date();
    const issues = await cli
      .listAssigned({ host, repository })
      .catch((error: unknown) => {
        this.logger.warn(`${cli.source} couldn't list issues`, error);

        throw new BadGatewayException(
          `${cli.source} couldn't read the issues of ${repository}. Check that you're still signed in to ${host} and that the repository has issues turned on.`,
        );
      });
    const canAdd = !this.todoIssuesService.isCreatingIssue();

    const [todos, dismissed] = await Promise.all([
      this.prisma.projectTodo.findMany({
        where: { projectId, issueUrl: { not: null } },
      }),
      this.prisma.dismissedIssue.findMany({ where: { projectId } }),
    ]);
    const todosByIssue = new Map(
      todos.map((todo) => [issueKey(todo.issueUrl ?? ''), todo]),
    );
    const dismissedKeys = new Set(dismissed.map(({ url }) => issueKey(url)));
    const result: TIssueSyncResult = { added: 0, updated: 0 };

    for (const issue of issues) {
      const key = issueKey(issue.url);
      const todo = todosByIssue.get(key);

      if (todo) {
        if (await this.syncTodo(todo, issue, startedAt)) result.updated++;
      } else if (canAdd && !dismissedKeys.has(key)) {
        await this.prisma.projectTodo.create({
          data: {
            projectId,
            issueUrl: issue.url,
            ...toTodoFields(issue),
            completedAt: issue.isClosed ? (issue.closedAt ?? new Date()) : null,
          },
        });
        result.added++;
      }
    }

    return result;
  }

  private async syncTodo(
    todo: ProjectTodo,
    issue: TRemoteIssue,
    startedAt: Date,
  ): Promise<boolean> {
    if (todo.issueSyncPending && issue.updatedAt <= todo.updatedAt) {
      const { isPending } = await this.send(todo, issue.url, {});
      if (isPending) return false;

      await this.prisma.projectTodo.updateMany({
        where: { id: todo.id, updatedAt: todo.updatedAt },
        data: { issueSyncPending: false },
      });

      return true;
    }

    const changes = pickChanges(todo, toTodoFields(issue));
    if (Object.keys(changes).length === 0 && !todo.issueSyncPending) {
      return false;
    }

    const { count } = await this.prisma.projectTodo.updateMany({
      where: { id: todo.id, updatedAt: { lt: startedAt } },
      data: {
        ...withCompletedAt(changes, issue.closedAt),
        issueSyncPending: false,
      },
    });

    return count > 0;
  }

  private async send(
    todo: ProjectTodo,
    issueUrl: string,
    changes: TTodoChanges,
  ): Promise<{
    changes: TTodoChanges;
    isPending: boolean;
    warning: string | null;
  }> {
    const { title, description, dueDate, isCompleted } = todo;
    const unsent = todo.issueSyncPending
      ? { title, description, dueDate, isCompleted, ...changes }
      : changes;

    if (Object.keys(unsent).length === 0) {
      return { changes, isPending: false, warning: null };
    }

    try {
      const { cli, ref } = await findIssue(issueUrl);
      const issue = await cli.get(ref);
      const shortened = findShortenedText(issue);
      const differences = pickChanges(
        toTodoFields(issue),
        omitFields(unsent, shortened),
      );

      if (Object.keys(differences).length > 0) {
        await cli.update(ref, toIssueFields(differences));
      }

      const refused = shortened.filter((field) => field in changes);

      return {
        changes: omitFields(changes, shortened),
        isPending: false,
        warning:
          refused.length > 0
            ? `The ${refused.join(' and ')} wasn't changed, because the issue has more text than DevEye can hold. Edit it on the issue's page instead.`
            : null,
      };
    } catch (error) {
      this.logger.warn("Couldn't update a todo's issue", error);

      return {
        changes,
        isPending: true,
        warning:
          "Saved in DevEye, but its issue couldn't be updated. DevEye will try again at the next sync.",
      };
    }
  }
}

async function findIssue(issueUrl: string) {
  const ref = parseIssueUrl(issueUrl);
  const cli = ref && (await findSignedInCli(ref.host));
  if (!cli) throw new Error(`Not signed in to the host of ${issueUrl}`);

  return { cli, ref };
}

function withCompletedAt(changes: TTodoChanges, closedAt: Date | null = null) {
  return changes.isCompleted === undefined
    ? changes
    : {
        ...changes,
        completedAt: changes.isCompleted ? (closedAt ?? new Date()) : null,
      };
}
