import { execFileSync, execSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const APP = import.meta.dirname;
const VERSION_CONFIG = join(APP, "build", "version.json");

if (process.platform !== "win32") stop("Run this on Windows. CI builds the Linux installers.");
if (git("status", "--porcelain")) stop("Commit or stash your changes first.");

const tag = git("tag", "--points-at", "HEAD")
  .split("\n")
  .find((name) => /^v\d+\.\d+\.\d+$/.test(name));
if (!tag) stop("Check out a version tag first, for example: git checkout v0.1.0");
if (!git("ls-remote", "origin", `refs/tags/${tag}`).startsWith(git("rev-parse", tag)))
  stop(`GitLab has no ${tag}, or it points to another commit.`);

try {
  execFileSync("glab", ["release", "view", tag], { cwd: APP, stdio: "ignore" });
} catch {
  stop(`GitLab has no ${tag} release yet. The linux-installers job creates it when it finishes.`);
}

const version = tag.slice(1);
mkdirSync(join(APP, "build"), { recursive: true });
writeFileSync(VERSION_CONFIG, JSON.stringify({ version }));

run("pnpm install --frozen-lockfile");
run(`pnpm build --config "${VERSION_CONFIG}"`);
run(
  `glab release upload ${tag} "src-tauri/target/release/bundle/nsis/DCC_${version}_x64-setup.exe" --use-package-registry --package-name dcc`,
);

function git(...args: string[]): string {
  return execFileSync("git", args, { cwd: APP, encoding: "utf8" }).trim();
}

function run(command: string): void {
  execSync(command, { cwd: APP, stdio: "inherit" });
}

function stop(message: string): never {
  console.error(message);
  process.exit(1);
}
