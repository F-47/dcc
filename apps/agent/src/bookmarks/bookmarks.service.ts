import type {
  TBookmark,
  TCreateBookmarkPayload,
  TRecentBookmarks,
  TUpdateBookmarkPayload,
} from '@deveye/shared';
import { Injectable, NotFoundException } from '@nestjs/common';
import { join, posix } from 'node:path';
import { pathExists } from '../common/file-checks.js';
import { resolveRepositoryFile } from '../common/repository-file.js';
import { PrismaService } from '../prisma/prisma.service.js';

const bookmarkInclude = {
  project: { select: { name: true, path: true } },
} as const;

type TStoredBookmark = {
  id: number;
  projectId: number;
  path: string;
  startLine: number | null;
  endLine: number | null;
  note: string | null;
  createdAt: Date;
  project: { name: string; path: string };
};

@Injectable()
export class BookmarksService {
  constructor(private readonly prisma: PrismaService) {}

  async recent(limit: number): Promise<TRecentBookmarks> {
    const [bookmarks, total] = await this.prisma.$transaction([
      this.prisma.bookmark.findMany({
        include: bookmarkInclude,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: limit,
      }),
      this.prisma.bookmark.count(),
    ]);

    return { items: await Promise.all(bookmarks.map(toBookmark)), total };
  }

  async findAll(projectId: number): Promise<TBookmark[]> {
    await this.findProject(projectId);

    const bookmarks = await this.prisma.bookmark.findMany({
      where: { projectId },
      include: bookmarkInclude,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    });

    return Promise.all(bookmarks.map(toBookmark));
  }

  async create(
    projectId: number,
    data: TCreateBookmarkPayload,
  ): Promise<TBookmark> {
    const project = await this.findProject(projectId);
    await resolveRepositoryFile(project.path, data.path);
    const path = posix.normalize(data.path);
    const lines = {
      startLine: data.startLine ?? null,
      endLine: data.endLine ?? null,
    };

    const existing = await this.prisma.bookmark.findFirst({
      where: { projectId, path, ...lines },
    });

    const bookmark = existing
      ? await this.prisma.bookmark.update({
          where: { id: existing.id },
          data: { ...(data.note !== undefined && { note: data.note }) },
          include: bookmarkInclude,
        })
      : await this.prisma.bookmark.create({
          data: {
            projectId,
            path,
            ...lines,
            note: data.note ?? null,
          },
          include: bookmarkInclude,
        });

    return toBookmark(bookmark);
  }

  async update(
    projectId: number,
    bookmarkId: number,
    data: TUpdateBookmarkPayload,
  ): Promise<TBookmark> {
    await this.findBookmark(projectId, bookmarkId);

    const bookmark = await this.prisma.bookmark.update({
      where: { id: bookmarkId },
      data: { note: data.note ?? null },
      include: bookmarkInclude,
    });

    return toBookmark(bookmark);
  }

  async remove(projectId: number, bookmarkId: number): Promise<void> {
    await this.findBookmark(projectId, bookmarkId);
    await this.prisma.bookmark.delete({ where: { id: bookmarkId } });
  }

  private async findProject(projectId: number) {
    const project = await this.prisma.project.findUnique({
      where: { id: projectId },
      select: { path: true },
    });

    if (!project) {
      throw new NotFoundException(`Project with ID ${projectId} not found`);
    }

    return project;
  }

  private async findBookmark(projectId: number, bookmarkId: number) {
    const bookmark = await this.prisma.bookmark.findFirst({
      where: { id: bookmarkId, projectId },
      select: { id: true },
    });

    if (!bookmark) {
      throw new NotFoundException(
        `Bookmark with ID ${bookmarkId} not found in project ${projectId}`,
      );
    }
  }
}

async function toBookmark(bookmark: TStoredBookmark): Promise<TBookmark> {
  return {
    id: bookmark.id,
    projectId: bookmark.projectId,
    projectName: bookmark.project.name,
    path: bookmark.path,
    startLine: bookmark.startLine,
    endLine: bookmark.endLine,
    note: bookmark.note,
    createdAt: bookmark.createdAt.toISOString(),
    isMissing: !(await pathExists(join(bookmark.project.path, bookmark.path))),
  };
}
