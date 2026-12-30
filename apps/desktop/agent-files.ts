import { build, type Plugin } from "esbuild";
import { spawn } from "node:child_process";
import { cp, mkdir, readFile, rm } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join, relative } from "node:path";

export const REPOSITORY = join(import.meta.dirname, "..", "..");
export const AGENT = join(REPOSITORY, "apps", "agent");
const COMPILED = join(import.meta.dirname, "build", "compiled");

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

/** Everything the agent needs except Node and its native modules, in the folders its code expects. */
export async function buildAgentFiles(output: string): Promise<void> {
  const outputAgent = join(output, "apps", "agent");

  for (const folder of [COMPILED, output]) await rm(folder, { recursive: true, force: true });

  await run("pnpm build:shared");
  await Promise.all([
    run("pnpm build:web"),
    // Not `nest build`, which would replace the files a running dev agent uses.
    run(
      `pnpm -C apps/agent exec tsc -p tsconfig.build.json --outDir "${COMPILED}" --incremental false --sourceMap false --declaration false`,
    ),
  ]);

  await Promise.all([
    ...ENTRY_FILES.map((entry) => bundle(entry, outputAgent)),
    copyTo(join(AGENT, "package.json"), join(outputAgent, "package.json")),
    copyTo(join(AGENT, "prisma", "migrations"), join(outputAgent, "prisma", "migrations")),
    copyTo(join(REPOSITORY, "apps", "web", "dist"), join(output, "apps", "web", "dist")),
  ]);
  await rm(COMPILED, { recursive: true, force: true });
}

/** better-sqlite3 has to be the copy Prisma uses. */
export function findNativePackages() {
  const sqlite = findPackage("better-sqlite3", findPackage("@prisma/adapter-better-sqlite3", AGENT));
  const bindings = findPackage("bindings", sqlite);

  return {
    nodePty: findPackage("node-pty", AGENT),
    sqlite,
    bindings,
    fileUriToPath: findPackage("file-uri-to-path", bindings),
  };
}

async function bundle(entry: string, outputAgent: string): Promise<void> {
  await build({
    entryPoints: [join(COMPILED, entry)],
    outfile: join(outputAgent, "dist", entry),
    bundle: true,
    platform: "node",
    format: "esm",
    // The oldest version the npm package supports.
    target: "node24",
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

function findPackage(name: string, from: string): string {
  const folders = createRequire(join(from, "package.json")).resolve.paths(name) ?? [];

  for (const folder of folders) {
    try {
      return dirname(createRequire(import.meta.url).resolve(join(folder, name, "package.json")));
    } catch {}
  }
  throw new Error(`Can't find ${name}. Run pnpm install first.`);
}

export async function copyTo(from: string, to: string): Promise<void> {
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
