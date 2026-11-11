import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Test, type TestingModule } from '@nestjs/testing';
import type { TGitCommitsQuery } from '@dcc/shared';
import { GitController } from './git.controller.js';
import { GitService } from './git.service.js';

describe('GitController', () => {
  let controller: GitController;

  const gitService = {
    status: vi.fn(),
    branches: vi.fn(),
    commits: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [GitController],
      providers: [
        {
          provide: GitService,
          useValue: gitService,
        },
      ],
    }).compile();

    controller = module.get<GitController>(GitController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should return Git status for a project', async () => {
    const result = { isGitRepository: true };
    gitService.status.mockResolvedValue(result);

    await expect(controller.status(1)).resolves.toEqual(result);

    expect(gitService.status).toHaveBeenCalledWith(1);
  });

  it('should return Git branches for a project', async () => {
    const result = [{ name: 'main', type: 'LOCAL', isCurrent: true }];
    gitService.branches.mockResolvedValue(result);

    await expect(controller.branches(1)).resolves.toEqual(result);

    expect(gitService.branches).toHaveBeenCalledWith(1);
  });

  it('should return paginated Git commits', async () => {
    const query: TGitCommitsQuery = {
      limit: 10,
      offset: 0,
      branch: 'develop',
    };
    const result = {
      items: [],
      pagination: {
        limit: 10,
        offset: 0,
        hasMore: false,
      },
    };

    gitService.commits.mockResolvedValue(result);

    await expect(controller.commits(1, query)).resolves.toEqual(result);

    expect(gitService.commits).toHaveBeenCalledWith(1, query);
  });
});
