import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { z } from 'zod';
import { writeText } from '../../common/text-file.js';

export const MARKER = 'dcc-alert-hook';
export const DEVEYE_FOLDER = join(homedir(), '.dcc');
const HOOK_SCRIPT = join(DEVEYE_FOLDER, `${MARKER}.mjs`);
const WINDOWS_HOOK = join(DEVEYE_FOLDER, `${MARKER}.cmd`);
const WINDOWS_POWERSHELL_HOOK = join(DEVEYE_FOLDER, `${MARKER}.ps1`);
const SYSTEM_FOLDER = join(process.env.SystemRoot ?? 'C:\\Windows', 'System32');
const WINDOWS_SHELL = join(SYSTEM_FOLDER, 'cmd.exe');
const WINDOWS_POWERSHELL = join(
  SYSTEM_FOLDER,
  'WindowsPowerShell',
  'v1.0',
  'powershell.exe',
);
// cmd drops the quotes around a path that holds one of these, so the hook then runs through PowerShell, which starts slower.
const NEEDS_POWERSHELL = /[&()@^]/.test(DEVEYE_FOLDER);

export class AlertHookConfigError extends Error {}

export const POST_ALERT_SOURCE = `function postAlert(hook) {
  const { DEVEYE_ALERT_URL: url, DEVEYE_TERMINAL_ID: id, DEVEYE_TERMINAL_TOKEN: token } = process.env;
  if (!url || !id || !token) return Promise.resolve();
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-DevEye-Terminal": id, "X-DevEye-Terminal-Token": token },
    body: JSON.stringify(hook),
    signal: AbortSignal.timeout(800),
  }).catch(() => {});
}`;

const HOOK_SCRIPT_SOURCE = `${POST_ALERT_SOURCE}

const text = (value, max) => (typeof value === "string" ? value.slice(0, max) : undefined);

function readInput() {
  return new Promise((resolve) => {
    let text = "";
    process.stdin.on("data", (chunk) => (text += chunk));
    process.stdin.on("end", () => resolve(text));
    setTimeout(() => resolve(text), 300);
  });
}

// Agents read a hook's stdout as its JSON reply, and an empty reply can deny a permission request.
process.stdout.write("{}");

const event = process.argv[2];
let input = {};
try {
  input = JSON.parse(await readInput());
} catch {}

// Only these fields: Claude's Stop input carries the whole final answer.
const message = event === "StopFailure" ? input.last_assistant_message : input.message;
const hook = {
  hook_event_name: event,
  notification_type: text(input.notification_type, 100),
  tool_name: text(input.tool_name, 100),
  is_interrupt: input.is_interrupt === true || undefined,
  message: text(message, 500),
};

await postAlert(hook);
process.exit(0);
`;

export async function writeHookScripts(): Promise<void> {
  await writeText(HOOK_SCRIPT, HOOK_SCRIPT_SOURCE);
  if (process.platform !== 'win32') return;

  if (NEEDS_POWERSHELL) {
    const node = process.execPath.replaceAll("'", "''");
    // Windows PowerShell reads a file without a byte order mark as ANSI.
    await writeText(
      WINDOWS_POWERSHELL_HOOK,
      `\ufeff& '${node}' "$PSScriptRoot\\${MARKER}.mjs" @args\r\n`,
    );
    return;
  }

  await writeText(
    WINDOWS_HOOK,
    `@"${process.execPath.replaceAll('%', '%%')}" "%~dp0${MARKER}.mjs" %*\r\n`,
  );
}

// Absolute paths only: Windows looks for a bare program name in the current folder first, and these hooks fire in any repo.
export function posixHookCommand(...args: string[]): string {
  return [process.execPath, HOOK_SCRIPT]
    .map((path) => `'${path.replaceAll('\\', '/').replaceAll("'", `'\\''`)}'`)
    .concat(args)
    .join(' ');
}

export function windowsHookCommand(...args: string[]): string {
  const launcher = NEEDS_POWERSHELL
    ? `${WINDOWS_POWERSHELL} -NoProfile -ExecutionPolicy Bypass -File "${WINDOWS_POWERSHELL_HOOK}"`
    : `${WINDOWS_SHELL} /c "${WINDOWS_HOOK}"`;

  return [launcher, ...args].join(' ');
}

// A file that can't be read counts as one without alerts, so it can't stop the tool from starting.
export async function hasDevEyeHook(file: string): Promise<boolean> {
  const text = await readFile(file, 'utf8').catch(() => null);
  return text?.includes(MARKER) ?? false;
}

export function parseJson<T>(
  file: string,
  text: string,
  schema: z.ZodType<T>,
): T {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new AlertHookConfigError(`${file} isn't valid JSON.`);
  }

  const result = schema.safeParse(value);
  if (!result.success) {
    throw new AlertHookConfigError(
      `${file} isn't in the shape DevEye expects.`,
    );
  }
  return result.data;
}

export function writeJson(file: string, config: unknown): Promise<void> {
  return writeText(file, `${JSON.stringify(config, null, 2)}\n`);
}
