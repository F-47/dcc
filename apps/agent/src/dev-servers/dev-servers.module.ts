import { Module } from '@nestjs/common';
import { ProjectsModule } from '../projects/projects.module.js';
import { DevServersController } from './dev-servers.controller.js';
import { DevServersService } from './dev-servers.service.js';

@Module({
  imports: [ProjectsModule],
  controllers: [DevServersController],
  providers: [DevServersService],
})
export class DevServersModule {}
