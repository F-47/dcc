import type { TProjectWebLinks } from '@deveye/shared';
import { Injectable } from '@nestjs/common';
import { GitCommands } from '../git/git.commands.js';
import { GitService } from '../git/git.service.js';
import { GitRemotesService } from '../project-git-account/git-remotes.service.js';
import { buildWebLinks, type TBranchState } from './web-links.js';

@Injectable()
export class ProjectWebLinksService {
  constructor(
    private readonly gitService: GitService,
    private readonly gitCommands: GitCommands,
    private readonly gitRemotes: GitRemotesService,
  ) {}

  async findForProject(projectId: number): Promise<TProjectWebLinks | null> {
    const path = await this.gitService.getProjectPath(projectId);

    if (!(await this.gitService.isGitRepository(path))) return null;

    const [[remote], branch] = await Promise.all([
      this.gitRemotes.findAll(path),
      this.gitCommands.run(['branch', '--show-current'], path),
    ]);

    if (!remote) return null;

    return buildWebLinks(
      remote,
      await this.readBranch(path, remote.name, branch.trim()),
    );
  }

  private async readBranch(
    path: string,
    remote: string,
    name: string,
  ): Promise<TBranchState | null> {
    if (!name) return null;

    const [isPushed, defaultBranch] = await Promise.all([
      this.gitCommands
        .run(
          [
            'rev-parse',
            '--verify',
            '--quiet',
            `refs/remotes/${remote}/${name}`,
          ],
          path,
        )
        .then(
          () => true,
          () => false,
        ),
      this.gitCommands
        .run(
          ['symbolic-ref', '--quiet', '--short', `refs/remotes/${remote}/HEAD`],
          path,
        )
        .then(
          (ref) => ref.trim().slice(remote.length + 1),
          () => null,
        ),
    ]);

    return { name, isPushed, isDefault: name === defaultBranch };
  }
}
