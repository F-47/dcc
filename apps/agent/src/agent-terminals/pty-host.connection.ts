import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createConnection, type Socket } from 'node:net';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { sendMessage } from './pty-host.protocol.js';

type TPtyHostAddress = { address: string; token: string };

const STATE_FOLDER = join(homedir(), '.dcc');
const STATE_FILE = join(STATE_FOLDER, 'pty-host.json');
const HOST_SCRIPT = fileURLToPath(new URL('./pty-host.js', import.meta.url));
const LAUNCH_TIMEOUT_MS = 5_000;
const RETRY_MS = 100;

// A launcher that exits at once leaves the host parentless, so `taskkill /T` on the agent (nest --watch) can't reach it.
const LAUNCHER = `require('node:child_process').spawn(process.execPath, [process.argv[1]], { detached: true, stdio: 'ignore', windowsHide: true }).unref()`;

type TPtyHostConnection = { socket: Socket; token: string };

export async function connectPtyHost(): Promise<TPtyHostConnection> {
  const saved = await readSavedHost();
  const running = saved && (await tryConnect(saved));
  if (running) return { socket: running, token: saved.token };

  const host = {
    address: newAddress(),
    token: randomBytes(32).toString('hex'),
  };
  await saveHost(host);
  launchHost(host);

  return { socket: await waitForHost(host), token: host.token };
}

function newAddress(): string {
  const id = randomBytes(8).toString('hex');

  return process.platform === 'win32'
    ? `\\\\.\\pipe\\dcc-pty-host-${id}`
    : join(STATE_FOLDER, `pty-host-${id}.sock`);
}

async function readSavedHost(): Promise<TPtyHostAddress | null> {
  try {
    const saved = JSON.parse(await readFile(STATE_FILE, 'utf8')) as unknown;
    const { address, token } = (saved ?? {}) as Partial<TPtyHostAddress>;

    return typeof address === 'string' && typeof token === 'string'
      ? { address, token }
      : null;
  } catch {
    return null;
  }
}

async function saveHost(host: TPtyHostAddress): Promise<void> {
  await mkdir(STATE_FOLDER, { recursive: true, mode: 0o700 });
  await writeFile(STATE_FILE, JSON.stringify(host), { mode: 0o600 });
}

function launchHost({ address, token }: TPtyHostAddress): void {
  spawn(process.execPath, ['-e', LAUNCHER, HOST_SCRIPT], {
    stdio: 'ignore',
    windowsHide: true,
    env: {
      ...process.env,
      DCC_PTY_HOST_ADDRESS: address,
      DCC_PTY_HOST_TOKEN: token,
    },
  }).on('error', () => {});
}

async function waitForHost(host: TPtyHostAddress): Promise<Socket> {
  const deadline = Date.now() + LAUNCH_TIMEOUT_MS;

  while (Date.now() < deadline) {
    const socket = await tryConnect(host);
    if (socket) return socket;
    await sleep(RETRY_MS);
  }

  throw new Error("The terminal host didn't start.");
}

function tryConnect(host: TPtyHostAddress): Promise<Socket | null> {
  return new Promise((resolve) => {
    const socket = createConnection(host.address);

    socket.once('error', () => resolve(null));
    socket.once('connect', () => {
      sendMessage(socket, { type: 'hello', token: host.token });
      resolve(socket);
    });
  });
}
