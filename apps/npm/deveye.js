#!/usr/bin/env node
import { existsSync, readFileSync } from "node:fs";
import { createConnection } from "node:net";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const PORT = 4777;
const FOLDER = fileURLToPath(new URL(".", import.meta.url));
const AGENT = join(FOLDER, "apps", "agent");
const { version } = JSON.parse(readFileSync(join(FOLDER, "package.json"), "utf8"));

const HELP = `DevEye ${version}

Usage: deveye [--version] [--help]

Starts DevEye and opens it in your browser. Press Ctrl+C to stop it.
Your data is in the .deveye folder in your home folder, shared with the desktop app.`;

const [option] = process.argv.slice(2);

if (option === "--version" || option === "-v") console.log(version);
else if (option === "--help" || option === "-h") console.log(HELP);
else if (option) fail(`Unknown option "${option}".\n\n${HELP}`);
else await start();

async function start() {
  const system = `${process.platform}-${process.arch}`;
  const database = join("lib", "binding", `node-v${process.versions.modules}-${system}`);
  if (!existsSync(join(FOLDER, "node_modules", "better-sqlite3", database))) {
    return fail(
      `DevEye doesn't run on Node.js ${process.versions.node} on ${system}. It needs Node.js 24 or 26 on 64-bit Windows, macOS or Linux (x64 only).`,
    );
  }

  // Checked before the agent starts, because starting it already updates the database a running copy uses.
  if (await isPortUsed()) {
    return fail(
      (await isDevEyeRunning())
        ? `DevEye is already running, as the desktop app or in another terminal. Use that one, or quit it first.`
        : `Another program uses port ${PORT}, which DevEye needs. Close it, then start DevEye again.`,
    );
  }

  // Settings of the project in the current folder, from its .env file too, must not reach DevEye.
  for (const name of ["DATABASE_URL", "PORT", "CORS_ORIGINS"]) delete process.env[name];
  process.chdir(AGENT);

  process.argv.push("--app");
  await import("./apps/agent/dist/src/main.js");
}

function isPortUsed() {
  return new Promise((resolve) => {
    const socket = createConnection({ port: PORT, host: "127.0.0.1" });

    socket.once("connect", () => {
      socket.destroy();
      resolve(true);
    });
    socket.once("error", () => resolve(false));
  });
}

async function isDevEyeRunning() {
  try {
    const response = await fetch(`http://127.0.0.1:${PORT}/api/health`, { signal: AbortSignal.timeout(15_000) });
    const body = await response.json();
    const health = body.data ?? body;

    return health.status === "ok" && typeof health.uptime === "number";
  } catch {
    return false;
  }
}

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}
