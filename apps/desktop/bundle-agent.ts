import { build, type Plugin } from "esbuild";
import { spawn } from "node:child_process";
import { cp, mkdir, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { basename, dirname, join, relative } from "node:path";
import { writeThirdPartyLicenses } from "./third-party-licenses.ts";

const REPOSITORY = join(import.meta.dirname, "..", "..");
const AGENT = join(REPOSITORY, "apps", "agent");
const BUILD_FOLDER = join(import.meta.dirname, "build");
const COMPILED = join(BUILD_FOLDER, "compiled");
const OUTPUT = join(BUILD_FOLDER, "agent");
const OUTPUT_AGENT = join(OUTPUT, "apps", "agent");

// Each runs as its own process or worker, so each needs its own file.
const ENTRY_FILES = [
  "src/main.js",
  "src/agent-terminals/pty-host/host.js",
  "src/ai-tools/history/opencode/database.worker.js",
  "src/dev-servers/orphan-guard.process.js",
  "src/ssh-servers/ssh-askpass.process.js",
];

// Nest looks for these itself and works without them.
const OPTIONAL_PACKAGES = [
  "@nestjs/microservices",
  "class-transformer",
  "class-validator",
  "bufferutil",
  "utf-8-validate",
];

for (const folder of [COMPILED, OUTPUT]) await rm(folder, { recursive: true, force: true });

await run("pnpm build:shared");
await Promise.all([
  run("pnpm build:web"),
  // Not `nest build`, which would replace the files a running dev agent uses.
  run(
    `pnpm -C apps/agent exec tsc -p tsconfig.build.json --outDir "${COMPILED}" --incremental false --sourceMap false --declaration false`,
  ),
]);

await Promise.all([
  ...ENTRY_FILES.map(bundle),
  copyNativePackages(),
  copyTo(join(AGENT, "package.json"), join(OUTPUT_AGENT, "package.json")),
  copyTo(join(AGENT, "prisma", "migrations"), join(OUTPUT_AGENT, "prisma", "migrations")),
  copyTo(join(REPOSITORY, "apps", "web", "dist"), join(OUTPUT, "apps", "web", "dist")),
  // The native modules were installed for this Node version, so it has to be the one that ships.
  copyTo(process.execPath, join(OUTPUT, basename(process.execPath))),
  copyTo(join(REPOSITORY, "LICENSE"), join(OUTPUT, "LICENSE.txt")),
  writeThirdPartyLicenses(join(OUTPUT, "THIRD-PARTY-LICENSES.txt")),
]);
await rm(COMPILED, { recursive: true, force: true });

console.log(`Agent ready in ${OUTPUT}`);

async function bundle(entry: string): Promise<void> {
  await build({
    entryPoints: [join(COMPILED, entry)],
    outfile: join(OUTPUT_AGENT, "dist", entry),
    bundle: true,
    platform: "node",
    format: "esm",
    target: "node26",
    mainFields: ["module", "main"],
    nodePaths: [join(AGENT, "node_modules")],
    external: ["better-sqlite3", "node-pty", ...OPTIONAL_PACKAGES],
    keepNames: true,
    minifyWhitespace: true,
    logLevel: "warning",
    banner: {
      js: "import { createRequire as createBundleRequire } from 'node:module'; const require = createBundleRequire(import.meta.url);",
    },
    plugins: [keepModulePaths(dirname(join(COMPILED, entry)))],
  });
}

// Code that finds files next to itself would otherwise look next to the bundle.
function keepModulePaths(entryFolder: string): Plugin {
  return {
    name: "keep-module-paths",
    setup({ onLoad }) {
      onLoad({ filter: /[\\/]compiled[\\/].*\.js$/ }, async ({ path }) => {
        const code = await readFile(path, "utf8");
        const from = JSON.stringify(`./${relative(entryFolder, path).replaceAll("\\", "/")}`);

        return {
          contents: code.replaceAll(
            /new URL\(\s*('[^']+'),\s*import\.meta\.url\s*\)/g,
            (_, file: string) => `new URL(${file}, new URL(${from}, import.meta.url))`,
          ),
        };
      });
    },
  };
}

async function copyNativePackages(): Promise<void> {
  const nodePty = findPackage("node-pty", AGENT);
  const sqlite = findPackage("better-sqlite3", findPackage("@prisma/adapter-better-sqlite3", AGENT));
  const bindings = findPackage("bindings", sqlite);
  // node-pty has no ready-made Linux version, so installing it compiles one.
  const ptyBinary =
    process.platform === "linux"
      ? join("build", "Release", "pty.node")
      : join("prebuilds", `${process.platform}-${process.arch}`);

  await Promise.all([
    copyPackage("node-pty", nodePty, ["lib", ptyBinary]),
    copyPackage("better-sqlite3", sqlite, ["lib", join("build", "Release", "better_sqlite3.node")]),
    copyPackage("bindings", bindings, ["bindings.js"]),
    copyPackage("file-uri-to-path", findPackage("file-uri-to-path", bindings), ["index.js"]),
  ]);
}

function findPackage(name: string, from: string): string {
  const folders = createRequire(join(from, "package.json")).resolve.paths(name) ?? [];

  for (const folder of folders) {
    try {
      return dirname(createRequire(import.meta.url).resolve(join(folder, name, "package.json")));
    } catch {}
  }
  throw new Error(`Can't find ${name}. Run pnpm install first.`);
}

async function copyPackage(name: string, from: string, paths: string[]): Promise<void> {
  for (const path of ["package.json", ...paths]) {
    await copyTo(join(from, path), join(OUTPUT_AGENT, "node_modules", name, path));
  }
}

async function copyTo(from: string, to: string): Promise<void> {
  await mkdir(dirname(to), { recursive: true });
  await cp(from, to, { recursive: true, filter: (path) => !/\.(pdb|map|test\.js)$/.test(path) });
}

function run(command: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, { cwd: REPOSITORY, shell: true, stdio: "inherit" });

    child.once("error", reject);
    child.once("exit", (code) => (code === 0 ? resolve() : reject(new Error(`Failed: ${command}`))));
  });
}
