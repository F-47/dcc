import type { TGitLoginSource } from '@dcc/shared';
import { z } from 'zod';
import { runTool } from '../common/run-tool.js';
import { GIT_LOGIN_STORES } from '../git-accounts/logins/git-logins.stores.js';

const ISSUE_LIMIT = 100;
const TIMEOUT_MS = 12_000;
const MAX_OUTPUT_BYTES = 20_000_000;
const ISSUE_URL =
  /^https?:\/\/([^/]+)\/(.+?)(?:\/-)?\/(?:issues|work_items)\/(\d+)$/;

const urlSchema = z.url({ protocol: /^https?$/ });

const githubIssueSchema = z
  .object({
    title: z.string(),
    body: z.string().nullable(),
    html_url: urlSchema,
    state: z.string(),
    updated_at: z.coerce.date(),
    closed_at: z.coerce.date().nullable(),
  })
  .transform((issue) => ({
    title: issue.title,
    description: issue.body ?? '',
    url: issue.html_url,
    isClosed: issue.state === 'closed',
    updatedAt: issue.updated_at,
    closedAt: issue.closed_at,
    dueDate: undefined,
  }));

const gitlabIssueSchema = z
  .object({
    title: z.string(),
    description: z.string().nullable(),
    web_url: urlSchema,
    state: z.string(),
    updated_at: z.coerce.date(),
    closed_at: z.coerce.date().nullable(),
    due_date: z.iso.date().nullable(),
  })
  .transform((issue) => ({
    title: issue.title,
    description: issue.description ?? '',
    url: issue.web_url,
    isClosed: issue.state === 'closed',
    updatedAt: issue.updated_at,
    closedAt: issue.closed_at,
    dueDate: issue.due_date,
  }));

export type TRemoteIssue = {
  title: string;
  description: string;
  url: string;
  isClosed: boolean;
  updatedAt: Date;
  closedAt: Date | null;
  // undefined: this host's issues have no due date.
  dueDate: string | null | undefined;
};

export type TIssueFields = {
  title: string;
  description: string;
  dueDate: string | null;
  isClosed: boolean;
};

export type TIssuePlace = { host: string; repository: string };
export type TIssueRef = TIssuePlace & { number: string };

export type TIssueCli = {
  source: TGitLoginSource;
  listAssigned: (place: TIssuePlace) => Promise<TRemoteIssue[]>;
  get: (ref: TIssueRef) => Promise<TRemoteIssue>;
  create: (
    place: TIssuePlace,
    issue: Omit<TIssueFields, 'isClosed'>,
  ) => Promise<string>;
  update: (ref: TIssueRef, changes: Partial<TIssueFields>) => Promise<void>;
};

const githubCli: TIssueCli = {
  source: 'GitHub CLI',
  listAssigned: async ({ host, repository }) => {
    const query = new URLSearchParams({
      assignee: await findGithubLogin(host),
      state: 'all',
      sort: 'updated',
      per_page: String(ISSUE_LIMIT),
    });
    const items = z
      .array(z.looseObject({ pull_request: z.unknown().optional() }))
      .parse(await callGithub(host, `repos/${repository}/issues?${query}`));

    return z
      .array(githubIssueSchema)
      .parse(items.filter((item) => !item.pull_request));
  },
  get: async ({ host, repository, number }) =>
    githubIssueSchema.parse(
      await callGithub(host, `repos/${repository}/issues/${number}`),
    ),
  create: async ({ host, repository }, { title, description }) => {
    const issue = await callGithub(host, `repos/${repository}/issues`, 'POST', {
      title,
      body: description,
      'assignees[]': await findGithubLogin(host),
    });

    return githubIssueSchema.parse(issue).url;
  },
  update: async ({ host, repository, number }, changes) => {
    const { title, description, isClosed } = changes;
    const fields = {
      ...(title !== undefined && { title }),
      ...(description !== undefined && { body: description }),
      ...(isClosed !== undefined && { state: isClosed ? 'closed' : 'open' }),
    };

    if (Object.keys(fields).length === 0) return;

    await callGithub(
      host,
      `repos/${repository}/issues/${number}`,
      'PATCH',
      fields,
    );
  },
};

const gitlabCli: TIssueCli = {
  source: 'GitLab CLI',
  listAssigned: async (place) => {
    const query = new URLSearchParams({
      scope: 'assigned_to_me',
      state: 'all',
      order_by: 'updated_at',
      per_page: String(ISSUE_LIMIT),
    });

    return z
      .array(gitlabIssueSchema)
      .parse(await callGitlab(place.host, `${gitlabIssues(place)}?${query}`));
  },
  get: async (ref) =>
    gitlabIssueSchema.parse(
      await callGitlab(ref.host, `${gitlabIssues(ref)}/${ref.number}`),
    ),
  create: async (place, { title, description, dueDate }) => {
    const user = await callGitlab(place.host, 'user');
    const { id } = z.object({ id: z.number() }).parse(user);
    const issue = await callGitlab(place.host, gitlabIssues(place), 'POST', {
      title,
      description,
      assignee_id: String(id),
      ...(dueDate ? { due_date: dueDate } : {}),
    });

    return gitlabIssueSchema.parse(issue).url;
  },
  update: async (ref, { title, description, dueDate, isClosed }) => {
    await callGitlab(ref.host, `${gitlabIssues(ref)}/${ref.number}`, 'PUT', {
      ...(title !== undefined && { title }),
      ...(description !== undefined && { description }),
      ...(dueDate !== undefined && { due_date: dueDate ?? '' }),
      ...(isClosed !== undefined && {
        state_event: isClosed ? 'close' : 'reopen',
      }),
    });
  },
};

export const ISSUE_CLIS: TIssueCli[] = [githubCli, gitlabCli];

export async function findSignedInCli(host: string): Promise<TIssueCli | null> {
  for (const cli of ISSUE_CLIS) {
    const store = GIT_LOGIN_STORES.find(({ source }) => source === cli.source);
    const logins = (await store?.find().catch(() => null)) ?? [];

    if (logins.some((login) => login.host === host)) return cli;
  }

  return null;
}

export function parseIssueUrl(url: string): TIssueRef | null {
  const match = ISSUE_URL.exec(url);

  return match
    ? { host: match[1], repository: match[2], number: match[3] }
    : null;
}

// GitLab can return the same issue under /issues/ or /work_items/.
export function issueKey(url: string): string {
  const ref = parseIssueUrl(url);

  return ref
    ? `${ref.host}/${ref.repository}#${ref.number}`.toLowerCase()
    : url;
}

function gitlabIssues({ repository }: TIssuePlace) {
  return `projects/${encodeURIComponent(repository)}/issues`;
}

async function findGithubLogin(host: string) {
  const user = await callGithub(host, 'user');

  return z.object({ login: z.string() }).parse(user).login;
}

function callGithub(...args: TApiCall) {
  return callApi('gh', ...args);
}

function callGitlab(...args: TApiCall) {
  return callApi('glab', ...args);
}

type TApiCall = [
  host: string,
  endpoint: string,
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT',
  fields?: Record<string, string>,
];

async function callApi(
  command: 'gh' | 'glab',
  ...[host, endpoint, method = 'GET', fields = {}]: TApiCall
): Promise<unknown> {
  const output = await runTool(
    command,
    [
      'api',
      endpoint,
      `--hostname=${host}`,
      `--method=${method}`,
      ...Object.entries(fields).map(
        ([name, value]) => `--raw-field=${name}=${value}`,
      ),
    ],
    { timeout: TIMEOUT_MS, maxBuffer: MAX_OUTPUT_BYTES },
  );

  return JSON.parse(output);
}
