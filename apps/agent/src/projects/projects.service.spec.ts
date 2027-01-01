import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { GitConfigReleaseService } from '../git/git-config-release.service.js';
import type { ProjectMetadataService } from './project-metadata/project-metadata.service.js';
import { ProjectsService } from './projects.service.js';

describe('ProjectsService', () => {
  let service: ProjectsService;
  const findUnique = vi.fn();
  const detect = vi.fn();
  const save = vi.fn();
  const tx = {};

  beforeEach(() => {
    vi.resetAllMocks();
    const prisma = {
      project: { findUnique },
      $transaction: (run: (client: object) => unknown) => run(tx),
    };
    service = new ProjectsService(
      prisma as unknown as PrismaService,
      { detect, save } as unknown as ProjectMetadataService,
      {} as GitConfigReleaseService,
    );
  });

  describe('scan', () => {
    it('scans the folder again and returns the saved result', async () => {
      const stack = { packages: [] };
      const scanned = { id: 1, path: 'C:/app', packages: [] };
      findUnique
        .mockResolvedValueOnce({
          id: 1,
          path: 'C:/app',
          packages: ['old'],
          appChoices: [],
        })
        .mockResolvedValueOnce(scanned);
      detect.mockResolvedValue(stack);

      await expect(service.scan(1)).resolves.toEqual({
        ...scanned,
        folderMissing: true,
      });
      expect(detect).toHaveBeenCalledWith('C:/app', []);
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
