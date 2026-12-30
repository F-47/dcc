import { Module } from '@nestjs/common';
import { DevServersModule } from '../dev-servers/dev-servers.module.js';
import { DockerModule } from '../docker/docker.module.js';
import { GitModule } from '../git/git.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ProjectsModule } from '../projects/projects.module.js';
import { TodosModule } from '../todos/todos.module.js';
import { WorkflowsModule } from '../workflows/workflows.module.js';
import { McpAccessService } from './mcp-access.service.js';
import { McpServerController } from './mcp-server.controller.js';
import { McpToolsService } from './mcp-tools.service.js';

@Module({
  imports: [
    DevServersModule,
    DockerModule,
    GitModule,
    PrismaModule,
    ProjectsModule,
    TodosModule,
    WorkflowsModule,
  ],
  controllers: [McpServerController],
  providers: [McpAccessService, McpToolsService],
})
export class McpServerModule {}
