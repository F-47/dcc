import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { DevServersController } from './dev-servers.controller.js';
import { DevServersGateway } from './dev-servers.gateway.js';
import { DevServersService } from './dev-servers.service.js';

@Module({
  imports: [AuthModule, ProjectsModule],
  controllers: [DevServersController],
  providers: [DevServersService, DevServersGateway],
  exports: [DevServersService],
})
export class DevServersModule {}
