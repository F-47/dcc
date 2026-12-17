import { BadRequestException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service.js';
import { GitConfigReleaseService } from '../git/git-config-release.service.js';
import { ProjectMetadataService } from './project-metadata/project-metadata.service.js';
import { ProjectsService } from './projects.service.js';

describe('ProjectsService', () => {
  let service: ProjectsService;
  const findUnique = vi.fn();
  const detect = vi.fn();
  const save = vi.fn();
  const tx = {};

  beforeEach(async () => {
    vi.resetAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProjectsService,
        {
          provide: PrismaService,
          useValue: {
            project: { findUnique },
            $transaction: (run: (client: object) => unknown) => run(tx),
          },
        },
        { provide: ProjectMetadataService, useValue: { detect, save } },
        { provide: GitConfigReleaseService, useValue: {} },
      ],
    }).compile();

    service = module.get<ProjectsService>(ProjectsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('scan', () => {
    it('scans the folder again and returns the saved result', async () => {
      const stack = { packages: [] };
      const scanned = { id: 1, path: 'C:/app', packages: [] };
      findUnique
        .mockResolvedValueOnce({ id: 1, path: 'C:/app', packages: ['old'] })
        .mockResolvedValueOnce(scanned);
      detect.mockResolvedValue(stack);

      await expect(service.scan(1)).resolves.toBe(scanned);
      expect(detect).toHaveBeenCalledWith('C:/app');
      expect(save).toHaveBeenCalledWith(1, stack, tx);
    });

    it('keeps the last result when the folder is gone', async () => {
      findUnique.mockResolvedValue({ id: 1, path: 'C:/gone' });
      detect.mockRejectedValue(new BadRequestException());

      await expect(service.scan(1)).rejects.toThrow(BadRequestException);
      expect(save).not.toHaveBeenCalled();
    });
  });
});
