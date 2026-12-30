import type { TSkillInstall, TSkillInstallResult } from '@deveye/shared';
import {
  BadGatewayException,
  BadRequestException,
  GatewayTimeoutException,
  NotFoundException,
} from '@nestjs/common';
import { exec } from 'node:child_process';
import { homedir } from 'node:os';
import { promisify } from 'node:util';
import { DEVEYE_FOLDER } from '../../agent-terminals/alerts/hook-files.js';

const execAsync = promisify(exec);

const INSTALL_TIMEOUT_MS = 3 * 60_000;
const INSTALL_OUTPUT_MAX_BYTES = 10 * 1024 * 1024;
const NOT_IN_SOURCE = 'No matching skill found in source';

type TInstallEntry = {
  name: string;
  status: string;
  path?: string;
  reason?: string;
  security?: {
    flagged?: boolean;
    findings?: { summary?: string }[];
    details?: string;
  };
};

export async function installSkill(
  { source, skill }: TSkillInstall,
  target: { global: true } | { projectPath: string },
): Promise<TSkillInstallResult> {
  const isGlobal = 'global' in target;
  const args = [
    '-y',
    'skills',
    'add',
    source,
    '-s',
    skill,
    '-a',
    'claude-code',
    '-a',
    'codex',
    '-a',
    'antigravity',
    '-y',
    '--json',
    ...(isGlobal ? ['-g'] : []),
  ];

  const entry = await runSkillsCli(
    args,
    'projectPath' in target ? target.projectPath : homedir(),
  );

  if (entry?.reason === NOT_IN_SOURCE) {
    throw new NotFoundException(
      `${source} no longer has a skill named "${skill}". skills.sh can still list skills that were renamed or removed; open its page to check.`,
    );
  }

  if (entry?.status !== 'installed' || !entry.path) {
    throw new BadRequestException(
      entry?.reason ?? `Couldn't install ${skill} from ${source}`,
    );
  }

  return {
    name: entry.name,
    path: entry.path,
    securityWarning: entry.security?.flagged
      ? securityWarningOf(entry.security)
      : null,
  };
}

async function runSkillsCli(
  args: string[],
  cwd: string,
): Promise<TInstallEntry | undefined> {
  try {
    // Runs through a shell so Windows finds the npx.cmd shim; safe only because skillInstallSchema allows no shell characters.
    // Without its own prefix, npx would use the project's .npmrc and its own copy of "skills".
    const npx = `npx --prefix "${DEVEYE_FOLDER}"`;
    const { stdout } = await execAsync([npx, ...args].join(' '), {
      cwd,
      encoding: 'utf8',
      windowsHide: true,
      timeout: INSTALL_TIMEOUT_MS,
      maxBuffer: INSTALL_OUTPUT_MAX_BYTES,
    });

    return parseEntries(stdout)[0];
  } catch (error) {
    const stdout = (error as { stdout?: string }).stdout ?? '';
    const entry = parseEntries(stdout)[0];

    if (entry) return entry;

    if ((error as { killed?: boolean }).killed) {
      throw new GatewayTimeoutException(
        'The install took more than 3 minutes. Check your internet connection and try again.',
      );
    }

    throw new BadGatewayException(
      "Couldn't run npx skills. Check that Node.js is installed.",
    );
  }
}

function parseEntries(stdout: string): TInstallEntry[] {
  const start = stdout.indexOf('[');
  if (start === -1) return [];

  try {
    return JSON.parse(stdout.slice(start)) as TInstallEntry[];
  } catch {
    return [];
  }
}

function securityWarningOf(security: NonNullable<TInstallEntry['security']>) {
  const summaries = (security.findings ?? [])
    .map((finding) => finding.summary)
    .filter(Boolean);
  const details = security.details ? ` See ${security.details}` : '';

  return `skills.sh's security audit flagged this skill${
    summaries.length ? `: ${summaries.join(', ')}` : ''
  }.${details}`;
}
