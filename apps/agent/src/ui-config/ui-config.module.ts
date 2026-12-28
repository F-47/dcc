import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { UiConfigGateway } from './ui-config.gateway.js';
import { UiConfigService } from './ui-config.service.js';

@Module({
  imports: [AuthModule],
  providers: [UiConfigService, UiConfigGateway],
})
export class UiConfigModule {}
