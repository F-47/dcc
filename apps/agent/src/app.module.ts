import {
  Module,
  type MiddlewareConsumer,
  type NestModule,
} from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { AgentTerminalsModule } from './agent-terminals/agent-terminals.module.js';
import { AiToolsModule } from './ai-tools/ai-tools.module.js';
import { AliasesModule } from './aliases/aliases.module.js';
import { AuthModule } from './auth/auth.module.js';
import { ApiExceptionsFilter } from './common/filters/api-exceptions.filter.js';
import { LocalHostMiddleware } from './common/local-host/local-host.middleware.js';
import { TransformInterceptor } from './common/interceptors/transform.interceptor.js';
import configuration from './config/configuration.js';
import { GitAccountsModule } from './git-accounts/git-accounts.module.js';
import { GitModule } from './git/git.module.js';
import { GitSshKeysModule } from './git-ssh-keys/git-ssh-keys.module.js';
import { EditorsModule } from './editors/editors.module.js';
import { EnvFilesModule } from './env-files/env-files.module.js';
import { DesktopModule } from './desktop/desktop.module.js';
import { DevServersModule } from './dev-servers/dev-servers.module.js';
import { DockerModule } from './docker/docker.module.js';
import { AuthGuard } from './auth/auth.guard.js';
import { HealthModule } from './health/health.module.js';
import { McpServerModule } from './mcp-server/mcp-server.module.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { ProjectGitAccountModule } from './project-git-account/project-git-account.module.js';
import { ProjectSummaryModule } from './project-summary/project-summary.module.js';
import { ProjectsModule } from './projects/projects.module.js';
import { BookmarksModule } from './bookmarks/bookmarks.module.js';
import { FilesModule } from './files/files.module.js';
import { SshServersModule } from './ssh-servers/ssh-servers.module.js';
import { StatsModule } from './stats/stats.module.js';
import { UiConfigModule } from './ui-config/ui-config.module.js';
import { TodosModule } from './todos/todos.module.js';
import { WorkflowsModule } from './workflows/workflows.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [configuration],
    }),
    PrismaModule,
    HealthModule,
    ProjectsModule,
    ProjectSummaryModule,
    AuthModule,
    GitModule,
    GitAccountsModule,
    GitSshKeysModule,
    EditorsModule,
    EnvFilesModule,
    ProjectGitAccountModule,
    TodosModule,
    WorkflowsModule,
    AiToolsModule,
    AliasesModule,
    AgentTerminalsModule,
    DesktopModule,
    DevServersModule,
    DockerModule,
    McpServerModule,
    SshServersModule,
    StatsModule,
    FilesModule,
    BookmarksModule,
    UiConfigModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_INTERCEPTOR, useClass: TransformInterceptor },
    { provide: APP_FILTER, useClass: ApiExceptionsFilter },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(LocalHostMiddleware).forRoutes('{*path}');
  }
}
