import type { TIssueTarget } from '@deveye/shared';
import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
} from '@nestjs/common';
import { GitService } from '../git/git.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { findRepositoryPath } from '../project-git-account/git-remote.parser.js';
import { GitRemotesService } from '../project-git-account/git-remotes.service.js';
import { TodosService } from './todos.service.js';
import { findSignedInCli } from './issue-clis.js';

@Injectable()
export class TodoIssuesService {
  private readonly logger = new Logger(TodoIssuesService.name);
  private readonly creating = new Set<number>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly todosService: TodosService,
    private readonly gitService: GitService,
    private readonly gitRemotes: GitRemotesService,
  ) {}

  async findTarget(projectId: number): Promise<TIssueTarget> {
    try {
      const { host, repository } = await this.findRepository(projectId);

      return { repository: `${host}/${repository}`, reason: null };
    } catch (error) {
      if (error instanceof BadRequestException) {
        return { repository: null, reason: error.message };
      }

      throw error;
    }
  }

  // An issue being created is already online but not linked to its todo yet.
  isCreatingIssue(): boolean {
    return this.creating.size > 0;
  }

  async createIssue(projectId: number, todoId: number) {
    const todo = await this.todosService.findOne(projectId, todoId);

    if (todo.issueUrl || this.creating.has(todoId)) {
      throw new ConflictException('This todo already has an issue.');
    }

    this.creating.add(todoId);

    try {
      const { cli, host, repository } = await this.findRepository(projectId);
      const issueUrl = await cli
        .create(
          { host, repository },
          {
            title: todo.title,
            description: todo.description ?? '',
            dueDate: todo.dueDate?.toISOString().slice(0, 10) ?? null,
          },
        )
        .catch((error: unknown) => {
          this.logger.warn(`${cli.source} couldn't create an issue`, error);

          throw new BadGatewayException(
            `${cli.source} didn't confirm the new issue in ${repository}. Check that you're signed in to ${host} and may create issues there, and look for the issue before trying again.`,
          );
        });

      return await this.prisma.projectTodo.update({
        where: { id: todoId, projectId },
        data: { issueUrl },
      });
    } finally {
      this.creating.delete(todoId);
    }
  }

  async findRepository(projectId: number) {
    const projectPath = await this.gitService.getProjectPath(projectId);
    const [remote] = (await this.gitService.isGitRepository(projectPath))
      ? await this.gitRemotes.findAll(projectPath)
      : [];
    const repository =
      remote && findRepositoryPath(remote.url)?.replace(/\.git\/?$|\/$/, '');

    if (!repository) {
      throw new BadRequestException(
        'This project has no GitHub or GitLab remote.',
      );
    }

    const cli = await findSignedInCli(remote.host);

    if (!cli) {
      throw new BadRequestException(
        `Sign in to ${remote.host} with the GitHub CLI (gh) or GitLab CLI (glab) first.`,
      );
    }

    return { cli, host: remote.host, repository };
  }
}
