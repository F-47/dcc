import {
  createTodoPayloadSchema,
  DEV_SERVER_LOG_LIMIT,
  projectsQuerySchema,
  startDevServerPayloadSchema,
  startTestRunSchema,
} from '@deveye/shared';
import { McpServer } from '@modelcontextprotocol/server';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { DevServersService } from '../dev-servers/dev-servers.service.js';
import { DockerService } from '../docker/docker.service.js';
import { GitService } from '../git/git.service.js';
import { ProjectsService } from '../projects/projects.service.js';
import { IssueSyncService } from '../todos/issue-sync.service.js';
import { TodosService } from '../todos/todos.service.js';
import { WorkflowsService } from '../workflows/workflows.service.js';

const projectId = z.int().positive().describe('Project id from list_projects');
const serverId = z
  .uuid()
  .describe('Id from list_dev_servers, start_dev_server or run_tests');
const workflowId = z
  .int()
  .positive()
  .describe('Workflow id from list_workflows');

const READS = { readOnlyHint: true, openWorldHint: false };
const CHANGES = { destructiveHint: false, openWorldHint: false };

function reply(data: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(data) }] };
}

@Injectable()
export class McpToolsService {
  constructor(
    private readonly projects: ProjectsService,
    private readonly git: GitService,
    private readonly devServers: DevServersService,
    private readonly todos: TodosService,
    private readonly issueSync: IssueSyncService,
    private readonly workflows: WorkflowsService,
    private readonly docker: DockerService,
  ) {}

  createServer(isLookOnly: boolean): McpServer {
    const server = new McpServer(
      { name: 'deveye', title: 'DevEye', version: '1.0.0' },
      {
        instructions:
          'DevEye manages the local projects on this computer. Call list_projects first and match the path to the current folder to get its projectId. Before starting a dev server, check list_dev_servers: it may already be running.',
      },
    );

    this.addProjectTools(server);
    this.addRunningTools(server);
    if (!isLookOnly) {
      this.addRunTools(server);
      this.addTodoChanges(server);
    }

    return server;
  }

  private addProjectTools(server: McpServer): void {
    server.registerTool(
      'list_projects',
      {
        description:
          'List the projects registered in DevEye, with their folder and stack. "search" matches the name or path.',
        inputSchema: projectsQuerySchema,
        annotations: READS,
      },
      async (query) => {
        const { items, pagination } = await this.projects.findAll(query);

        return reply({
          projects: items.map((project) => ({
            id: project.id,
            name: project.name,
            path: project.path,
            group: project.group,
            folderMissing: project.folderMissing,
            language: project.metadata?.language,
            framework: project.metadata?.framework,
            packageManager: project.metadata?.packageManager,
          })),
          pagination,
        });
      },
    );

    server.registerTool(
      'list_scripts',
      {
        description:
          'List the package.json scripts of a project, per workspace. Use the workspace path and script name with start_dev_server.',
        inputSchema: z.strictObject({ projectId }),
        annotations: READS,
      },
      async ({ projectId }) =>
        reply(await this.projects.findScripts(projectId)),
    );

    server.registerTool(
      'get_git_overview',
      {
        description:
          'Get the branch, changed files, ahead and behind counts and last 5 commits of a project.',
        inputSchema: z.strictObject({ projectId }),
        annotations: READS,
      },
      async ({ projectId }) => reply(await this.git.overview(projectId)),
    );

    server.registerTool(
      'list_todos',
      {
        description: "List a project's todos, open ones first.",
        inputSchema: z.strictObject({ projectId }),
        annotations: READS,
      },
      async ({ projectId }) => reply(await this.todos.findAll(projectId)),
    );

    server.registerTool(
      'get_docker_status',
      {
        description:
          "Get a project's Docker Compose services, their state and ports, and which ports are taken by something else.",
        inputSchema: z.strictObject({ projectId }),
        annotations: READS,
      },
      async ({ projectId }) => {
        const { services, ...overview } = await this.docker.overview(projectId);

        return reply({
          ...overview,
          // The connection URL holds the database password.
          services: services.map((service) => ({
            ...service,
            connectionUrl: undefined,
          })),
        });
      },
    );
  }

  private addRunningTools(server: McpServer): void {
    server.registerTool(
      'list_dev_servers',
      {
        description:
          'List the dev servers started from DevEye in every project, with status, URL and port. Servers started elsewhere are not listed.',
        annotations: READS,
      },
      () => reply(this.devServers.findAll()),
    );

    server.registerTool(
      'get_dev_server_logs',
      {
        description:
          'Get the status, exit code and newest log lines of a dev server or test run, oldest line first.',
        inputSchema: z.strictObject({
          serverId,
          lines: z.int().min(1).max(DEV_SERVER_LOG_LIMIT).default(100),
        }),
        annotations: READS,
      },
      ({ serverId, lines }) => {
        const { status, exitCode } = this.devServers.findOne(serverId);

        return reply({
          status,
          exitCode,
          logs: this.devServers
            .getLogs(serverId)
            .slice(-lines)
            .map(({ stream, text }) => ({ stream, text })),
        });
      },
    );

    server.registerTool(
      'list_workflows',
      {
        description:
          'List the saved workflows, which start several servers and commands together, with their last run.',
        annotations: READS,
      },
      async () => reply(await this.workflows.findAll()),
    );
  }

  private addRunTools(server: McpServer): void {
    server.registerTool(
      'start_dev_server',
      {
        description:
          'Start a package.json script as a dev server in DevEye. It returns before the server is ready: read its logs to see when it is.',
        inputSchema: startDevServerPayloadSchema.extend({ projectId }),
        annotations: CHANGES,
      },
      async ({ projectId, ...options }) =>
        reply(await this.devServers.start(projectId, options)),
    );

    server.registerTool(
      'restart_dev_server',
      {
        description: 'Stop a dev server and start it again.',
        inputSchema: z.strictObject({ serverId }),
        annotations: CHANGES,
      },
      async ({ serverId }) => reply(await this.devServers.restart(serverId)),
    );

    server.registerTool(
      'stop_dev_server',
      {
        description: 'Stop a dev server or test run.',
        inputSchema: z.strictObject({ serverId }),
        annotations: { ...CHANGES, idempotentHint: true },
      },
      async ({ serverId }) => reply(await this.devServers.stop(serverId)),
    );

    server.registerTool(
      'run_tests',
      {
        description:
          'Run a test script from package.json, shown on the Tests page in DevEye. It returns before the tests finish: read get_dev_server_logs until the status is STOPPED (passed) or CRASHED (failed). Do not use watch scripts, which never finish.',
        inputSchema: startTestRunSchema.extend({ projectId }),
        annotations: CHANGES,
      },
      async ({ projectId, ...options }) =>
        reply(await this.devServers.startTestRun(projectId, options)),
    );

    server.registerTool(
      'run_workflow',
      {
        description:
          'Start a saved workflow. It returns before every step is ready: call list_workflows to follow it.',
        inputSchema: z.strictObject({ workflowId }),
        annotations: CHANGES,
      },
      async ({ workflowId }) => reply(await this.workflows.run(workflowId)),
    );

    server.registerTool(
      'stop_workflow',
      {
        description: 'Stop a workflow and the servers it started.',
        inputSchema: z.strictObject({ workflowId }),
        annotations: { ...CHANGES, idempotentHint: true },
      },
      async ({ workflowId }) => reply(await this.workflows.stop(workflowId)),
    );
  }

  private addTodoChanges(server: McpServer): void {
    server.registerTool(
      'add_todo',
      {
        description: 'Add a todo to a project.',
        inputSchema: createTodoPayloadSchema.extend({ projectId }),
        annotations: CHANGES,
      },
      async ({ projectId, ...todo }) =>
        reply(await this.todos.create(projectId, todo)),
    );

    server.registerTool(
      'set_todo_completion',
      {
        description:
          'Mark a todo as done or open again. If the todo has an issueUrl, this also closes or reopens that issue on GitHub or GitLab.',
        inputSchema: z.strictObject({
          projectId,
          todoId: z.int().positive(),
          isCompleted: z.boolean(),
        }),
        annotations: {
          destructiveHint: false,
          idempotentHint: true,
          openWorldHint: true,
        },
      },
      async ({ projectId, todoId, isCompleted }) =>
        reply(await this.issueSync.update(projectId, todoId, { isCompleted })),
    );
  }
}
