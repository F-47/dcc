import type { TIssueSyncResult } from '@dcc/shared';
import { BadGatewayException, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { issueKey } from './issue-clis.js';
import { toTodoFields } from './issue-fields.js';
import { TodoIssuesService } from './todo-issues.service.js';
import { TodosService } from './todos.service.js';

@Injectable()
export class IssueSyncService {
  private readonly logger = new Logger(IssueSyncService.name);
  private readonly running = new Map<number, Promise<TIssueSyncResult>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly todosService: TodosService,
    private readonly todoIssuesService: TodoIssuesService,
  ) {}

  async remove(projectId: number, todoId: number) {
    const { issueUrl } = await this.todosService.findOne(projectId, todoId);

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
    const known = new Set(
      [
        ...todos.map(({ issueUrl }) => issueUrl ?? ''),
        ...dismissed.map(({ url }) => url),
      ].map(issueKey),
    );
    const result: TIssueSyncResult = { added: 0 };

    for (const issue of issues) {
      if (!canAdd || known.has(issueKey(issue.url))) continue;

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

    return result;
  }
}
