import { Module } from '@nestjs/common';
import { GitModule } from '../git/git.module.js';
import { RepositoryActivityReader } from './repository-activity.js';
import { StatsController } from './stats.controller.js';
import { StatsService } from './stats.service.js';

@Module({
  imports: [GitModule],
  controllers: [StatsController],
  providers: [StatsService, RepositoryActivityReader],
})
export class StatsModule {}
