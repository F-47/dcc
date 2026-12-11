import { rm } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { TAlertTool } from './alert-tools.js';
import {
  ENDPOINT_FILE_SOURCE,
  POST_FOLDER_ALERT_SOURCE,
  readText,
  writeText,
} from './hook-files.js';

const PLUGIN_FILE = join(
  homedir(),
  '.config',
  'opencode',
  'plugins',
  'dcc-alerts.js',
);

const PLUGIN_SOURCE = `import { readFileSync } from "node:fs";

// Plugins run in OpenCode's shared background service, without the terminal's environment.
${ENDPOINT_FILE_SOURCE}
const ALERTS = {
  "session.execution.succeeded": ["Stop"],
  "permission.asked": ["PermissionRequest", "OpenCode needs your permission"],
  "form.created": ["PermissionRequest", "OpenCode has a question for you"],
};

${POST_FOLDER_ALERT_SOURCE}

// The service loads this plugin once per folder and every copy sees every event, so copies share this state.
const state = (globalThis.__dccAlerts ??= { folders: new Map(), sentAt: new Map() });
const MAX_REMEMBERED = 500;

function isFirstCopy(key) {
  if (Date.now() - (state.sentAt.get(key) ?? 0) < 3000) return false;
  if (state.sentAt.size > MAX_REMEMBERED) state.sentAt.clear();
  state.sentAt.set(key, Date.now());
  return true;
}

function rememberFolder(sessionID, folder) {
  if (state.folders.size > MAX_REMEMBERED) state.folders.clear();
  state.folders.set(sessionID, folder);
}

async function folderOf(ctx, sessionID) {
  if (state.folders.has(sessionID)) return state.folders.get(sessionID);
  try {
    const session = await ctx.session.get({ sessionID });
    const folder = session?.parentID ? null : (session?.location?.directory ?? null);
    rememberFolder(sessionID, folder);
    return folder;
  } catch {
    return null;
  }
}

async function onEvent(ctx, type, data = {}) {
  if (type === "session.created") {
    rememberFolder(data.sessionID, data.parentID ? null : data.location?.directory);
    return;
  }

  const alert = ALERTS[type];
  const sessionID = data.sessionID ?? data.form?.sessionID;
  if (!alert || !sessionID || !isFirstCopy(sessionID + type)) return;

  const folder = await folderOf(ctx, sessionID);
  if (folder) await postFolderAlert({ hook_event_name: alert[0], tool: "opencode", cwd: folder, message: alert[1] });
}

export default {
  id: "dcc-alerts",
  setup: async (ctx) => {
    if (typeof ctx?.event?.subscribe !== "function") return async () => {};
    const controller = new AbortController();
    void (async () => {
      for await (const event of ctx.event.subscribe({ signal: controller.signal })) await onEvent(ctx, event.type, event.data);
    })().catch(() => {});
    return async () => controller.abort();
  },
};
`;

export const opencodeAlerts: TAlertTool = {
  isOn: async () => (await readText(PLUGIN_FILE)) !== null,
  install: () => writeText(PLUGIN_FILE, PLUGIN_SOURCE),
  remove: () => rm(PLUGIN_FILE, { force: true }),
  launchArgs: () => Promise.resolve([]),
  matchesByFolder: true,
  setupNote: null,
  limitation: null,
};
