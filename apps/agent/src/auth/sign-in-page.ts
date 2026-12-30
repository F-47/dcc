import { mkdir, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { openPath } from '../common/open-path.js';
import { SIGN_IN_LINK_TTL_MS } from './auth.service.js';

export function signInUrl(url: string, secret: string): string {
  return `${url}/pair#link=${secret}`;
}

// A link given to the browser directly would show the secret in the system's process list.
export async function openSignedIn(url: string, secret: string) {
  const folder = join(homedir(), '.dcc');
  const page = join(folder, 'sign-in.html');

  await mkdir(folder, { recursive: true, mode: 0o700 });
  await rm(page, { force: true });
  await writeFile(
    page,
    `<!doctype html><title>DevEye</title><meta http-equiv="refresh" content="0;url=${signInUrl(url, secret)}">`,
    { flag: 'wx', mode: 0o600 },
  );
  setTimeout(
    () => void rm(page, { force: true }).catch(() => {}),
    SIGN_IN_LINK_TTL_MS,
  ).unref();

  await openPath(page);
}
