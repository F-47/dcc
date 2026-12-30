import type { TAiPlan } from '@deveye/shared';
import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

type TClaudeConfig = {
  oauthAccount?: {
    organizationType?: unknown;
    subscriptionCreatedAt?: unknown;
  };
};

const PLAN_LABELS: Record<string, string> = {
  claude_free: 'Free',
  claude_pro: 'Pro',
  claude_max: 'Max',
  claude_team: 'Team',
  claude_enterprise: 'Enterprise',
};

export async function readClaudePlan(): Promise<TAiPlan | null> {
  const text = await readFile(join(homedir(), '.claude.json'), 'utf8').catch(
    () => null,
  );
  if (!text) return null;

  let account: TClaudeConfig['oauthAccount'];

  try {
    account = (JSON.parse(text) as TClaudeConfig).oauthAccount;
  } catch {
    return null;
  }

  const type = account?.organizationType;
  if (typeof type !== 'string') return null;

  const since = account?.subscriptionCreatedAt;

  return {
    label: PLAN_LABELS[type] ?? type.replace(/^claude_/, ''),
    since: typeof since === 'string' ? since : null,
  };
}
