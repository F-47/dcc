import { basename, join } from "node:path";
import { buildAgentFiles, copyTo, findNativePackages, REPOSITORY } from "./agent-files.ts";
import { writeThirdPartyLicenses } from "./third-party-licenses.ts";

const OUTPUT = join(import.meta.dirname, "build", "agent");

await buildAgentFiles(OUTPUT);
await Promise.all([
  copyNativePackages(),
  // The native modules were installed for this Node version, so it has to be the one that ships.
  copyTo(process.execPath, join(OUTPUT, basename(process.execPath))),
  copyTo(join(REPOSITORY, "LICENSE"), join(OUTPUT, "LICENSE.txt")),
  writeThirdPartyLicenses(join(OUTPUT, "THIRD-PARTY-LICENSES.txt"), { hasDesktopApp: true }),
]);

console.log(`Agent ready in ${OUTPUT}`);

async function copyNativePackages(): Promise<void> {
  const { nodePty, sqlite, bindings, fileUriToPath } = findNativePackages();
  // node-pty has no ready-made Linux version, so installing it compiles one.
  const ptyBinary =
    process.platform === "linux"
      ? join("build", "Release", "pty.node")
      : join("prebuilds", `${process.platform}-${process.arch}`);

  await Promise.all([
    copyPackage("node-pty", nodePty, ["lib", ptyBinary]),
    copyPackage("better-sqlite3", sqlite, ["lib", join("build", "Release", "better_sqlite3.node")]),
    copyPackage("bindings", bindings, ["bindings.js"]),
    copyPackage("file-uri-to-path", fileUriToPath, ["index.js"]),
  ]);
}

async function copyPackage(name: string, from: string, paths: string[]): Promise<void> {
  for (const path of ["package.json", ...paths]) {
    await copyTo(join(from, path), join(OUTPUT, "apps", "agent", "node_modules", name, path));
  }
}
