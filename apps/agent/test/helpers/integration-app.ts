import type { INestApplication, ModuleMetadata } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { App } from 'supertest/types.js';
import { ApiExceptionsFilter } from '../../src/common/filters/api-exceptions.filter.js';
import { PrismaModule } from '../../src/prisma/prisma.module.js';
import { createTestDatabase } from './test-database.js';

type Options = {
  imports: NonNullable<ModuleMetadata['imports']>;
  providers?: ModuleMetadata['providers'];
  configure?: (app: INestApplication<App>) => void;
};

export async function createIntegrationApp({
  imports,
  providers,
  configure,
}: Options) {
  const directory = await mkdtemp(join(tmpdir(), 'dcc-integration-'));
  let app: INestApplication<App> | undefined;

  try {
    const databaseUrl = await createTestDatabase(directory);
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          load: [() => ({ databaseUrl })],
        }),
        PrismaModule,
        ...imports,
      ],
      providers,
    }).compile();
    app = module.createNestApplication<INestApplication<App>>();
    app.setGlobalPrefix('api');
    app.useGlobalFilters(new ApiExceptionsFilter());
    configure?.(app);
    await app.init();

    const startedApp = app;
    return {
      app: startedApp,
      directory,
      async close() {
        try {
          await startedApp.close();
        } finally {
          await rm(directory, { recursive: true, force: true });
        }
      },
    };
  } catch (error) {
    try {
      await app?.close();
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
    throw error;
  }
}

export type TIntegrationApp = Awaited<ReturnType<typeof createIntegrationApp>>;
