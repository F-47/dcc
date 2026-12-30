import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { createConnection, type Socket } from 'node:net';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { sendMessage } from './protocol.js';

type TPtyHostAddress = { address: string; token: string; version?: string };

const STATE_FOLDER = join(homedir(), '.dcc');
const STATE_FILE = join(STATE_FOLDER, 'pty-host.json');
const HOST_SCRIPT = fileURLToPath(new URL('./host.js', import.meta.url));
const LAUNCH_TIMEOUT_MS = 5_000;
const RETRY_MS = 100;

// A launcher that exits at once leaves the host parentless, so `taskkill /T` on the agent (nest --watch) can't reach it.
const LAUNCHER = `require('node:child_process').spawn(process.execPath, [process.argv[1]], { detached: true, stdio: 'ignore', windowsHide: true }).unref()`;

type TPtyHostConnection = {
  socket: Socket;
  token: string;
  isOutdated: boolean;
};

export async function connectPtyHost({
  startNew = false,
} = {}): Promise<TPtyHostConnection> {
  const version = await readHostVersion();
  const saved = startNew ? null : await readSavedHost();
  const running = saved && (await tryConnect(saved));
  if (running) {
    return {
      socket: running,
      token: saved.token,
      isOutdated: saved.version !== version,
    };
  }

  const host = {
    address: newAddress(),
    token: randomBytes(32).toString('hex'),
    version,
  };
  await saveHost(host);
  launchHost(host);

  return {
    socket: await waitForHost(host),
    token: host.token,
    isOutdated: false,
  };
}

async function readHostVersion(): Promise<string> {
  const folder = dirname(HOST_SCRIPT);
  const files = (await readdir(folder)).filter((file) => file.endsWith('.js'));
  const hash = createHash('sha256');
  for (const file of files.sort())
    hash.update(await readFile(join(folder, file)));

  return hash.digest('hex');
}

function newAddress(): string {
  const id = randomBytes(8).toString('hex');

  return process.platform === 'win32'
    ? `\\\\.\\pipe\\deveye-pty-host-${id}`
    : join(STATE_FOLDER, `pty-host-${id}.sock`);
}

async function readSavedHost(): Promise<TPtyHostAddress | null> {
  try {
    const saved = JSON.parse(await readFile(STATE_FILE, 'utf8')) as unknown;
    const { address, token, version } = (saved ??
      {}) as Partial<TPtyHostAddress>;

    return typeof address === 'string' && typeof token === 'string'
      ? { address, token, version }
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
      DEVEYE_PTY_HOST_ADDRESS: address,
      DEVEYE_PTY_HOST_TOKEN: token,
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
