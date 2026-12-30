import { statsQuerySchema, type TStatsQuery } from '@deveye/shared';
import { Controller, Get } from '@nestjs/common';
import { ZodQuery } from '../common/decorators/zod-validation.decorator.js';
import { StatsService } from './stats.service.js';

@Controller('stats')
export class StatsController {
  constructor(private readonly statsService: StatsService) {}

  @Get()
  get(@ZodQuery(statsQuerySchema) query: TStatsQuery) {
    return this.statsService.get(query.fresh);
  }
}
