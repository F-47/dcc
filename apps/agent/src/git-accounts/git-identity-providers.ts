import type { TGitAccount, TGitIdentityOption } from '@deveye/shared';
import { Logger } from '@nestjs/common';
import { z } from 'zod';
import { runTool } from '../common/run-tool.js';

const logger = new Logger('GitIdentityProviders');

const REQUEST_TIMEOUT_MS = 8_000;
const GITHUB_PRIVATE_EMAIL_DOMAIN = '@users.noreply.github.com';

const githubUserSchema = z.object({
  id: z.number(),
  login: z.string(),
  name: z.string().nullish(),
  email: z.string().nullish(),
});

const githubEmailsSchema = z.array(
  z.object({ email: z.string(), verified: z.boolean(), primary: z.boolean() }),
);

const gitlabUserSchema = z.object({
  username: z.string(),
  name: z.string().nullish(),
  email: z.string().nullish(),
  commit_email: z.string().nullish(),
});

// Asks the provider, through its own CLI, which emails belong to the account.
// An account no CLI knows, or a provider that cannot be reached, has no options.
export async function readProviderIdentities(
  account: TGitAccount,
): Promise<TGitIdentityOption[]> {
  try {
    if (account.sources.includes('GitHub CLI')) {
      return await readGithubIdentities(account);
    }

    if (account.sources.includes('GitLab CLI')) {
      return await readGitlabIdentities(account);
    }
  } catch (error) {
    // The message is left out, because a tool's output could contain account details.
    const { name, code } = error as { name?: string; code?: unknown };

    logger.warn(
      `${account.host} reported no identity (${name} ${String(code)})`,
    );
  }

  return [];
}

async function readGithubIdentities({ host, username }: TGitAccount) {
  // The token goes to gh through its environment only, for this one account.
  const token = await runTool('gh', [
    'auth',
    'token',
    `--hostname=${host}`,
    `--user=${username}`,
  ]);
  const tokenVariable =
    host === 'github.com' ? 'GH_TOKEN' : 'GH_ENTERPRISE_TOKEN';
  const request = async (path: string): Promise<unknown> =>
    JSON.parse(
      await runTool('gh', ['api', `--hostname=${host}`, path], {
        timeout: REQUEST_TIMEOUT_MS,
        env: { [tokenVariable]: token.trim() },
      }),
    );

  // Listing emails needs a permission that gh does not ask for by default.
  const [user, emails] = await Promise.all([
    request('user').then((data) => githubUserSchema.parse(data)),
    request('user/emails').then(
      (data) => githubEmailsSchema.parse(data),
      () => [],
    ),
  ]);

  const found = emails
    .filter(({ verified }) => verified)
    // The first one becomes the default.
    .sort((a, b) => Number(b.primary) - Number(a.primary))
    .map(({ email }) => email);

  if (user.email) found.push(user.email);

  if (host === 'github.com') {
    found.push(`${user.id}+${user.login}${GITHUB_PRIVATE_EMAIL_DOMAIN}`);
  }

  return toOptions(user.name ?? user.login, found, 'GitHub');
}

async function readGitlabIdentities({ host }: TGitAccount) {
  const user = gitlabUserSchema.parse(
    JSON.parse(
      await runTool('glab', ['api', `--hostname=${host}`, 'user'], {
        timeout: REQUEST_TIMEOUT_MS,
      }),
    ),
  );

  return toOptions(
    user.name ?? user.username,
    [user.commit_email, user.email],
    'GitLab',
  );
}

function toOptions(
  name: string,
  emails: (string | null | undefined)[],
  source: string,
): TGitIdentityOption[] {
  const unique = new Set(
    emails.flatMap((email) => (email ? [email.toLowerCase()] : [])),
  );

  return [...unique].map((email) => ({
    name,
    email,
    source: email.endsWith(GITHUB_PRIVATE_EMAIL_DOMAIN)
      ? 'Private GitHub email, hides your real one'
      : source,
  }));
}
