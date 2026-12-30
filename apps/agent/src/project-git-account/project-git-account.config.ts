import {
  type TGitAccount,
  JETBRAINS_GIT_SOURCE,
  MANUAL_GIT_SOURCE,
} from '@dcc/shared';
import { shellQuote } from '../common/run-tool.js';
import type { TGitConfig } from '../git/git-config.service.js';
import { loginKeys } from '../git/account-config-keys.js';

type TToolPaths = { gh: string | null; glab: string | null };

// The repository settings that make Git commit and authenticate as one account.
export function buildAccountConfig(
  account: TGitAccount & { name: string; email: string },
  origins: string[],
  tools: TToolPaths,
): TGitConfig | null {
  const helpers = buildCredentialHelpers(account, tools);

  if (!helpers) return null;

  const config: TGitConfig = {
    'user.name': [account.name],
    'user.email': [account.email],
  };

  for (const origin of origins) {
    const [helperKey, usernameKey] = loginKeys(origin);

    config[helperKey] = helpers;
    config[usernameKey] = [account.username];
  }

  return config;
}

function buildCredentialHelpers(
  account: TGitAccount,
  tools: TToolPaths,
): string[] | null {
  const helper = buildCredentialHelper(account, tools);

  // The empty value stops Git from also asking helpers set for the whole machine.
  if (helper) return ['', helper];

  // Without a value of its own, the project uses the helpers set for the whole machine.
  return account.sources.includes(MANUAL_GIT_SOURCE) ||
    account.sources.includes(JETBRAINS_GIT_SOURCE)
    ? []
    : null;
}

// No helper stores a token: each asks the tool that owns the login when Git needs it.
// Host and username are restricted to characters that are inert in a shell.
function buildCredentialHelper(
  { host, username, sources }: TGitAccount,
  { gh, glab }: TToolPaths,
): string | null {
  if (sources.includes('GitHub CLI') && gh) {
    // Unlike `gh auth git-credential`, this does not depend on the active account.
    return `!f() { test "$1" = get || exit 0; t=$(${shellQuote(gh)} auth token --hostname ${host} --user ${username}) && printf 'username=%s\\npassword=%s\\n' ${username} "$t"; }; f`;
  }

  if (sources.includes('GitLab CLI') && glab) {
    // glab keeps one account per host, so a different one must not be used silently.
    return `!f() { test "$1" = get || exit 0; test "$(${shellQuote(glab)} config get user --host ${host})" = ${username} || exit 0; ${shellQuote(glab)} auth git-credential get; }; f`;
  }

  return sources.includes('Windows Credential Manager') ||
    sources.includes('Git Credential Manager')
    ? 'manager'
    : null;
}
