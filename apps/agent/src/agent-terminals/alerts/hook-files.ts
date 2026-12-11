import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import type { z } from 'zod';

export const MARKER = 'dcc-alert-hook';
export const DCC_FOLDER = join(homedir(), '.dcc');
const HOOK_SCRIPT = join(DCC_FOLDER, `${MARKER}.mjs`);
const WINDOWS_HOOK = join(DCC_FOLDER, `${MARKER}.cmd`);
const WINDOWS_SHELL = join(
  process.env.SystemRoot ?? 'C:\\Windows',
  'System32',
  'cmd.exe',
);
const ALERT_ENDPOINT = join(DCC_FOLDER, 'alert-endpoint.json');

export class AlertHookConfigError extends Error {}

export const ENDPOINT_FILE_SOURCE = `const ENDPOINT_FILE = ${JSON.stringify(ALERT_ENDPOINT)};`;

export const POST_FOLDER_ALERT_SOURCE = `function postFolderAlert(hook) {
  try {
    const { url, token } = JSON.parse(readFileSync(ENDPOINT_FILE, "utf8"));
    return fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Dcc-Alert-Token": token },
      body: JSON.stringify(hook),
      signal: AbortSignal.timeout(800),
    }).catch(() => {});
  } catch {
    return Promise.resolve();
  }
}`;

const POST_ALERT_SOURCE = `function postAlert(hook) {
  const { DCC_ALERT_URL: url, DCC_TERMINAL_ID: id, DCC_TERMINAL_TOKEN: token } = process.env;
  if (!url || !id || !token) return Promise.resolve();
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Dcc-Terminal": id, "X-Dcc-Terminal-Token": token },
    body: JSON.stringify(hook),
    signal: AbortSignal.timeout(800),
  }).catch(() => {});
}`;

const HOOK_SCRIPT_SOURCE = `import { readFileSync } from "node:fs";

// Antigravity may run hooks without the terminal's environment, so the hook names its folder instead.
${ENDPOINT_FILE_SOURCE}

${POST_ALERT_SOURCE}

${POST_FOLDER_ALERT_SOURCE}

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

const [event, tool = "codex"] = process.argv.slice(2);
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

if (process.env.DCC_TERMINAL_ID) await postAlert(hook);
else if (tool === "antigravity") await postFolderAlert({ ...hook, tool, cwd: input.cwd ?? process.cwd() });
process.exit(0);
`;

export async function writeHookScripts(): Promise<void> {
  await writeText(HOOK_SCRIPT, HOOK_SCRIPT_SOURCE);
  if (process.platform === 'win32') {
    await writeText(
      WINDOWS_HOOK,
      `@"${process.execPath.replaceAll('%', '%%')}" "%~dp0${MARKER}.mjs" %*\r\n`,
    );
  }
}

export function writeAlertEndpoint(endpoint: {
  url: string;
  token: string;
}): Promise<void> {
  return writeText(ALERT_ENDPOINT, JSON.stringify(endpoint), 0o600);
}

// Absolute paths only: Windows looks for a bare program name in the current folder first, and these hooks fire in any repo.
export function posixHookCommand(...args: string[]): string {
  return [process.execPath, HOOK_SCRIPT]
    .map((path) => `'${path.replaceAll('\\', '/').replaceAll("'", `'\\''`)}'`)
    .concat(args)
    .join(' ');
}

export function windowsHookCommand(...args: string[]): string {
  return [`${WINDOWS_SHELL} /c "${WINDOWS_HOOK}"`, ...args].join(' ');
}

export function readText(file: string): Promise<string | null> {
  return readFile(file, 'utf8').catch(() => null);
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
    throw new AlertHookConfigError(`${file} isn't in the shape dcc expects.`);
  }
  return result.data;
}

export function writeJson(file: string, config: unknown): Promise<void> {
  return writeText(file, `${JSON.stringify(config, null, 2)}\n`);
}

// Windows fails two renames onto one file at once, so writes to a file wait for the one before.
const pendingWrites = new Map<string, Promise<void>>();

export function writeText(
  file: string,
  text: string,
  mode?: number,
): Promise<void> {
  const write = (pendingWrites.get(file) ?? Promise.resolve())
    .catch(() => {})
    .then(() => replaceFile(file, text, mode));
  pendingWrites.set(file, write);
  return write;
}

// Codex asks to re-trust a changed hook, and other tools read these files: skip unchanged ones, swap the rest in whole.
async function replaceFile(
  file: string,
  text: string,
  mode?: number,
): Promise<void> {
  if ((await readText(file)) === text) return;

  await mkdir(dirname(file), { recursive: true, mode: 0o700 });
  const temporary = `${file}.tmp`;
  try {
    await writeFile(temporary, text, { mode });
    await rename(temporary, file);
  } catch (error) {
    await rm(temporary, { force: true });
    throw error;
  }
}
