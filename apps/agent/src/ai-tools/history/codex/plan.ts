import type { TAiPlan } from '@deveye/shared';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { codexHome } from './skill-uses.js';

const AUTH_CLAIM = 'https://api.openai.com/auth';

type TCodexAuth = { tokens?: { id_token?: unknown } };

type TPlanClaim = {
  chatgpt_plan_type?: unknown;
  chatgpt_subscription_active_start?: unknown;
};

// auth.json holds login tokens: only the plan claim may leave this function.
function planClaim(idToken: unknown): TPlanClaim | null {
  if (typeof idToken !== 'string') return null;

  const payload = idToken.split('.')[1];
  if (!payload) return null;

  const claims = JSON.parse(
    Buffer.from(payload, 'base64url').toString('utf8'),
  ) as Record<string, unknown>;
  const claim = claims[AUTH_CLAIM];

  return claim && typeof claim === 'object' ? claim : null;
}

function planLabel(type: string): string {
  return type.charAt(0).toUpperCase() + type.slice(1);
}

export async function readCodexPlan(): Promise<TAiPlan | null> {
  const text = await readFile(join(codexHome(), 'auth.json'), 'utf8').catch(
    () => null,
  );
  if (!text) return null;

  let claim: TPlanClaim | null;

  try {
    claim = planClaim((JSON.parse(text) as TCodexAuth).tokens?.id_token);
  } catch {
    return null;
  }

  const type = claim?.chatgpt_plan_type;
  if (typeof type !== 'string' || !type) return null;

  const since = claim?.chatgpt_subscription_active_start;

  return {
    label: planLabel(type),
    since: typeof since === 'string' ? since : null,
  };
}
