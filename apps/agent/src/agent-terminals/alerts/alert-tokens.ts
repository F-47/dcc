import { createHmac, timingSafeEqual } from 'node:crypto';

const SESSION_ENV = 'DCC_TERMINAL_ID';
const TOKEN_ENV = 'DCC_TERMINAL_TOKEN';
const URL_ENV = 'DCC_ALERT_URL';
const FOLDER_TOKEN_ID = 'folder-alerts';

export function alertEnv(key: string, sessionId: string, port: number) {
  return {
    [SESSION_ENV]: sessionId,
    [TOKEN_ENV]: alertToken(key, sessionId),
    [URL_ENV]: alertUrl(port),
  };
}

export function isAlertToken(key: string, sessionId: string, token: string) {
  const expected = Buffer.from(alertToken(key, sessionId));
  const given = Buffer.from(token);

  return given.length === expected.length && timingSafeEqual(given, expected);
}

export function isFolderAlertToken(key: string, token: string) {
  return isAlertToken(key, FOLDER_TOKEN_ID, token);
}

export function folderAlertEndpoint(key: string, port: number) {
  return { url: alertUrl(port), token: alertToken(key, FOLDER_TOKEN_ID) };
}

function alertUrl(port: number) {
  return `http://127.0.0.1:${port}/api/ai/terminals/alerts`;
}

function alertToken(key: string, sessionId: string) {
  return createHmac('sha256', key).update(sessionId).digest('hex');
}
