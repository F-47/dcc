import { createHmac, timingSafeEqual } from 'node:crypto';

export const SESSION_ENV = 'DEVEYE_TERMINAL_ID';
export const TOKEN_ENV = 'DEVEYE_TERMINAL_TOKEN';
const URL_ENV = 'DEVEYE_ALERT_URL';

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

function alertUrl(port: number) {
  return `http://127.0.0.1:${port}/api/ai/terminals/alerts`;
}

function alertToken(key: string, sessionId: string) {
  return createHmac('sha256', key).update(sessionId).digest('hex');
}
