import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

// Tries the installed `deveye` command. It uses the real port, so quit DevEye before running this.
const URL = "http://127.0.0.1:4777";
const START_TIMEOUT_MS = 60_000;

// macOS allows 104 characters for the path of a socket, and its own temporary folder uses up half of them.
const temporary = process.platform === "win32" ? tmpdir() : "/tmp";
const home = await mkdtemp(join(temporary, "deveye-test-"));
// Like a user's project, whose settings DevEye has to ignore.
const project = await mkdtemp(join(temporary, "deveye-project-"));
await writeFile(join(project, ".env"), "DATABASE_URL=file:./wrong.db\nPORT=5999\n");

const { child, output } = startDevEye();
try {
  const code = await waitFor(() => /pairing code: (\d{6})/.exec(output())?.[1], "the pairing code");
  await waitFor(
    () =>
      fetch(`${URL}/api/health`).then(
        ({ ok }) => ok,
        () => false,
      ),
    "the agent",
  );

  assert.match(await (await fetch(URL)).text(), /<div id="root">/, "serves the web app");

  const { token } = await call<{ token: string }>("POST", "auth/pair", { code });
  const shell = process.platform === "win32" ? "powershell" : "bash";
  const terminal = await call<{ id: string }>("POST", "ai/terminals", { tool: shell }, token);
  await sleep(2_000);
  const terminals = await call<{ id: string; isRunning: boolean }[]>("GET", "ai/terminals", undefined, token);
  assert.equal(terminals.find(({ id }) => id === terminal.id)?.isRunning, true, "keeps a terminal running");
  await call("DELETE", `ai/terminals/${terminal.id}`, undefined, token);

  assert.doesNotMatch(output(), /\[Nest\]/, "keeps technical messages out of the terminal");

  const second = startDevEye();
  const [exitCode] = await once(second.child, "close");
  assert.equal(exitCode, 1, "refuses to start twice");
  assert.match(second.output(), /already running/);

  console.log(`The package works. It printed:\n${output()}`);
} catch (error) {
  console.error(output());
  throw error;
} finally {
  child.kill();
}
// The terminal host outlives DevEye and would keep this script's caller waiting.
process.exit();

function startDevEye() {
  let text = "";
  // npm's command is a .cmd file on Windows, which only starts through a shell.
  const child = spawn("deveye", { cwd: project, shell: true, env: { ...process.env, HOME: home, USERPROFILE: home } });
  for (const stream of [child.stdout, child.stderr]) stream.on("data", (data) => (text += data));

  return { child, output: () => text };
}

async function waitFor<T>(check: () => T | Promise<T>, name: string): Promise<NonNullable<T>> {
  const deadline = Date.now() + START_TIMEOUT_MS;

  while (Date.now() < deadline) {
    const result = await check();
    if (result) return result;
    await sleep(250);
  }
  throw new Error(`Timed out waiting for ${name}.`);
}

async function call<T>(method: string, path: string, body?: object, token?: string): Promise<T> {
  const response = await fetch(`${URL}/api/${path}`, {
    method,
    headers: {
      ...(body && { "content-type": "application/json" }),
      ...(token && { authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  const text = await response.text();
  assert.ok(response.ok, `${method} ${path}: ${response.status} ${text}`);

  const result = text ? JSON.parse(text) : undefined;
  return result?.data ?? result;
}
