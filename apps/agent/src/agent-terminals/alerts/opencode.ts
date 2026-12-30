import { rm } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { TAlertTool } from './alert-tools.js';
import { pathExists } from '../../common/file-checks.js';
import { writeText } from '../../common/text-file.js';
import { POST_ALERT_SOURCE } from './hook-files.js';

const PLUGIN_FILE = join(
  homedir(),
  '.config',
  'opencode',
  'plugins',
  'deveye-alerts.js',
);

const PLUGIN_SOURCE = `const ALERTS = {
  "session.execution.succeeded": ["Stop"],
  "permission.asked": ["PermissionRequest", "OpenCode needs your permission"],
  "form.created": ["PermissionRequest", "OpenCode has a question for you"],
};

${POST_ALERT_SOURCE}

// OpenCode loads this plugin once per folder and every copy sees every event, so copies share this state.
const state = (globalThis.__devEyeAlerts ??= { isMain: new Map(), sentAt: new Map() });
const MAX_REMEMBERED = 500;

function isFirstCopy(key) {
  if (Date.now() - (state.sentAt.get(key) ?? 0) < 3000) return false;
  if (state.sentAt.size > MAX_REMEMBERED) state.sentAt.clear();
  state.sentAt.set(key, Date.now());
  return true;
}

function rememberSession(sessionID, isMain) {
  if (state.isMain.size > MAX_REMEMBERED) state.isMain.clear();
  state.isMain.set(sessionID, isMain);
}

// A subagent has its own session, and its end is not the end of the user's task.
async function isMainSession(ctx, sessionID) {
  if (state.isMain.has(sessionID)) return state.isMain.get(sessionID);
  try {
    const session = await ctx.session.get({ sessionID });
    rememberSession(sessionID, Boolean(session) && !session.parentID);
    return state.isMain.get(sessionID);
  } catch {
    return false;
  }
}

async function onEvent(ctx, type, data = {}) {
  if (type === "session.created") {
    rememberSession(data.sessionID, !data.parentID);
    return;
  }

  const alert = ALERTS[type];
  const sessionID = data.sessionID ?? data.form?.sessionID;
  if (!alert || !sessionID || !isFirstCopy(sessionID + type)) return;

  if (await isMainSession(ctx, sessionID)) await postAlert({ hook_event_name: alert[0], message: alert[1] });
}

export default {
  id: "deveye-alerts",
  setup: async (ctx) => {
    if (!process.env.DEVEYE_TERMINAL_ID || typeof ctx?.event?.subscribe !== "function") return async () => {};
    const controller = new AbortController();
    void (async () => {
      for await (const event of ctx.event.subscribe({ signal: controller.signal })) await onEvent(ctx, event.type, event.data);
    })().catch(() => {});
    return async () => controller.abort();
  },
};
`;

export const opencodeAlerts: TAlertTool = {
  isOn: () => pathExists(PLUGIN_FILE),
  install: () => writeText(PLUGIN_FILE, PLUGIN_SOURCE),
  remove: () => rm(PLUGIN_FILE, { force: true }),
  // Plugins otherwise run in a shared background service without this terminal's environment.
  launchArgs: async () =>
    (await opencodeAlerts.isOn()) ? ['--standalone'] : [],
  setupNote: null,
  limitation: null,
};
