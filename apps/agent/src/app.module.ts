import { Module } from '@nestjs/common';
import { HealthModule } from './health/health.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ConfigModule } from '@nestjs/config';
import { ProjectsModule } from './projects/projects.module.js';
import configuration from './config/configuration.js';
import validateEnv from './config/validate-env.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
      validate: validateEnv,
    }),
    PrismaModule,
    HealthModule,
    ProjectsModule,
  ],
})
export class AppModule {}
