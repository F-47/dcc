import {
  type TGitAccount,
  type TGitAccountKey,
  JETBRAINS_GIT_SOURCE,
  MANUAL_GIT_SOURCE,
} from '@dcc/shared';
import { errorCodeOf } from '../common/file-checks.js';
import { runTool } from '../common/run-tool.js';
import { findGithubCliActiveUsers } from './logins/git-logins.stores.js';

const GITHUB_CLI_HELPER = /\bgh(\.exe)?['"]? auth git-credential$/;
const HELPER_KEYS = '^credential\\.(.*\\.)?helper$';

type THelperSetting = { key: string; helper: string };

// The accounts that projects without a login of their own push as, as far as DevEye can tell. Git only
// says who a helper answers for together with the password, so a login DevEye cannot detect is missed.
export async function findGlobalPushers(
  signedIn: TGitAccount[],
): Promise<TGitAccountKey[]> {
  const [settings, activeUsers] = await Promise.all([
    readHelperSettings(),
    findGithubCliActiveUsers(),
  ]);

  return signedIn
    .filter(({ host, username, sources }) => {
      if (
        sources.every(
          (source) =>
            source === MANUAL_GIT_SOURCE || source === JETBRAINS_GIT_SOURCE,
        )
      ) {
        return false;
      }

      return GITHUB_CLI_HELPER.test(findFirstHelper(settings, host) ?? '')
        ? activeUsers.get(host)?.toLowerCase() === username.toLowerCase()
        : signedIn.every(
            (other) => other.host !== host || other.username === username,
          );
    })
    .map(({ host, username }) => ({ host, username }));
}

// Git asks helpers in the order they are configured, and an empty one drops those before it.
function findFirstHelper(settings: THelperSetting[], host: string) {
  const keys = ['credential.helper', `credential.https://${host}.helper`];
  const matching = settings.filter(({ key }) => keys.includes(key));
  const lastReset = matching.findLastIndex(({ helper }) => helper === '');

  return matching.at(lastReset + 1)?.helper;
}

async function readHelperSettings(): Promise<THelperSetting[]> {
  try {
    const output = await runTool('git', [
      'config',
      '-z',
      '--get-regexp',
      HELPER_KEYS,
    ]);

    return output
      .split('\0')
      .slice(0, -1)
      .map((entry) => {
        const [key, ...lines] = entry.split('\n');

        return { key, helper: lines.join('\n') };
      });
  } catch (error) {
    // Git's way to say that no helper is configured.
    if (errorCodeOf(error) === 1) return [];

    throw error;
  }
}
