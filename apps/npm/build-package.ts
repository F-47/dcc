import { execFile } from "node:child_process";
import { chmod, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { buildAgentFiles, copyTo, findNativePackages, REPOSITORY } from "../desktop/agent-files.ts";
import { writeThirdPartyLicenses } from "../desktop/third-party-licenses.ts";

const BUILD_FOLDER = join(import.meta.dirname, "build");
const OUTPUT = join(BUILD_FOLDER, "package");
const MODULES = join(OUTPUT, "node_modules");

const SYSTEMS = ["win32-x64", "win32-arm64", "darwin-x64", "darwin-arm64", "linux-x64"];
// The module versions of Node 24 and 26. deveye.js names those versions in its error message.
const NODE_MODULE_VERSIONS = [137, 147];

type TPackageJson = { name: string; version: string; license: string; main: string };

const version = process.argv[2] ?? "0.0.0";
const packages = findNativePackages();

await buildAgentFiles(OUTPUT);
const bundled = await Promise.all([
  copyPackage(packages.nodePty, ["lib", "prebuilds", "LICENSE"]),
  copyPackage(packages.sqlite, ["lib", "LICENSE"]),
  copyPackage(packages.bindings, ["bindings.js", "LICENSE.md"]),
  copyPackage(packages.fileUriToPath, ["index.js", "LICENSE"]),
]);
await addDatabaseBinaries();
await addTerminalBinaries();
await Promise.all([
  ...["deveye.js", "README.md"].map((file) => copyTo(join(import.meta.dirname, file), join(OUTPUT, file))),
  copyTo(join(REPOSITORY, "LICENSE"), join(OUTPUT, "LICENSE")),
  writeThirdPartyLicenses(join(OUTPUT, "THIRD-PARTY-LICENSES.txt"), { hasDesktopApp: false }),
  writePackageJson(),
]);

console.log(`Package ready in ${OUTPUT}`);

async function writePackageJson(): Promise<void> {
  const dependencies = Object.fromEntries(bundled.map(({ name, version }) => [name, version]));

  await writeJson(join(OUTPUT, "package.json"), {
    name: "@f47/deveye",
    version,
    description: "A local dashboard for your dev projects: Git, dev servers, Docker, terminals and AI coding tools",
    keywords: ["dashboard", "developer-tools", "dev-server", "git", "docker", "terminal", "ai", "mcp"],
    license: "MIT",
    homepage: "https://deveye.vercel.app",
    repository: { type: "git", url: "git+https://github.com/F-47/deveye.git" },
    bugs: "https://github.com/F-47/deveye/issues",
    type: "module",
    bin: { deveye: "deveye.js" },
    engines: { node: ">=24" },
    dependencies,
    // npm blocks install scripts by default, so the native modules come ready to use inside the package.
    bundleDependencies: Object.keys(dependencies),
  });
}

/** Leaves out the install scripts and their dependencies, which npm would otherwise run and download. */
async function copyPackage(from: string, paths: string[]): Promise<TPackageJson> {
  const { name, version, license, main } = JSON.parse(
    await readFile(join(from, "package.json"), "utf8"),
  ) as TPackageJson;

  await Promise.all(paths.map((path) => copyTo(join(from, path), join(MODULES, name, path))));
  await writeJson(join(MODULES, name, "package.json"), { name, version, license, main });

  return { name, version, license, main };
}

/** Puts each file where the `bindings` package looks for the one that fits the running Node. */
async function addDatabaseBinaries(): Promise<void> {
  const { version } = JSON.parse(await readFile(join(packages.sqlite, "package.json"), "utf8")) as TPackageJson;
  const targets = NODE_MODULE_VERSIONS.flatMap((node) => SYSTEMS.map((system) => `node-v${node}-${system}`));

  await Promise.all(
    targets.map(async (target) => {
      const url = `https://github.com/WiseLibs/better-sqlite3/releases/download/v${version}/better-sqlite3-v${version}-${target}.tar.gz`;
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Can't download ${url}: ${response.status}`);

      const folder = join(BUILD_FOLDER, "downloads", target);
      const output = join(MODULES, "better-sqlite3", "lib", "binding", target);
      await Promise.all([folder, output].map((path) => mkdir(path, { recursive: true })));
      await writeFile(join(folder, "archive.tar.gz"), Buffer.from(await response.arrayBuffer()));
      // A full Windows path would look like a remote host to GNU tar.
      await promisify(execFile)("tar", ["-xzf", "archive.tar.gz"], { cwd: folder });
      await rename(join(folder, "build", "Release", "better_sqlite3.node"), join(output, "better_sqlite3.node"));
    }),
  );
  await rm(join(BUILD_FOLDER, "downloads"), { recursive: true });
}

/** node-pty comes with files for Windows and macOS. Its Linux one is compiled when it is installed. */
async function addTerminalBinaries(): Promise<void> {
  const prebuilds = join(MODULES, "node-pty", "prebuilds");

  // npm keeps this permission, but node-pty was published without it.
  for (const system of ["darwin-x64", "darwin-arm64"]) await chmod(join(prebuilds, system, "spawn-helper"), 0o755);

  if (`${process.platform}-${process.arch}` === "linux-x64") {
    await copyTo(join(packages.nodePty, "build", "Release", "pty.node"), join(prebuilds, "linux-x64", "pty.node"));
  } else {
    console.warn("Built without Linux terminals. Build on Linux x64 for a package to publish.");
  }
}

async function writeJson(path: string, content: object): Promise<void> {
  await writeFile(path, `${JSON.stringify(content, null, 2)}\n`);
}
