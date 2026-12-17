import type { TGitLoginSource } from '@dcc/shared';
import { z } from 'zod';
import { runTool } from '../common/run-tool.js';
import { GIT_LOGIN_STORES } from '../git-accounts/logins/git-logins.stores.js';

const TIMEOUT_MS = 12_000;
const urlSchema = z.url({ protocol: /^https?$/ });

const githubIssueSchema = z
  .object({ html_url: urlSchema })
  .transform((issue) => ({ url: issue.html_url }));

const gitlabIssueSchema = z
  .object({ web_url: urlSchema })
  .transform((issue) => ({ url: issue.web_url }));

export type TIssueFields = {
  title: string;
  description: string;
  dueDate: string | null;
};

export type TIssuePlace = { host: string; repository: string };

export type TIssueCli = {
  source: TGitLoginSource;
  create: (place: TIssuePlace, issue: TIssueFields) => Promise<string>;
};

const githubCli: TIssueCli = {
  source: 'GitHub CLI',
  create: async ({ host, repository }, { title, description }) => {
    const issue = await callGithub(host, `repos/${repository}/issues`, 'POST', {
      title,
      body: description,
      'assignees[]': await findGithubLogin(host),
    });

    return githubIssueSchema.parse(issue).url;
  },
};

const gitlabCli: TIssueCli = {
  source: 'GitLab CLI',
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
  method?: 'GET' | 'POST',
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
    { timeout: TIMEOUT_MS },
  );

  return JSON.parse(output);
}
