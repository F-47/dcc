import { exec } from "node:child_process";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { promisify } from "node:util";

const REPOSITORY = join(import.meta.dirname, "..", "..");
const LICENSE_FILE = /^(licen[cs]e|copying|copyright|notice|unlicense)/i;
const SEPARATOR = `\n\n${"=".repeat(80)}\n\n`;

type TPackage = { name: string; version: string; license: string; url: string; folder: string };

type TPnpmLicenses = Record<string, { name: string; versions: string[]; paths: string[] }[]>;

type TCargoMetadata = {
  packages: {
    id: string;
    name: string;
    version: string;
    license: string | null;
    manifest_path: string;
  }[];
  resolve: { root: string; nodes: { id: string; deps: { pkg: string; dep_kinds: { kind: string | null }[] }[] }[] };
};

// Most licenses ask for their text to come with every copy of the software.
export async function writeThirdPartyLicenses(
  output: string,
  { hasDesktopApp }: { hasDesktopApp: boolean },
): Promise<void> {
  // Only the desktop app ships Node and Rust code.
  const [node, npmPackages, crates] = await Promise.all([
    hasDesktopApp ? nodeLicense() : null,
    findNpmPackages(),
    hasDesktopApp ? findCrates() : [],
  ]);
  const packagesByText = Map.groupBy(
    await Promise.all(
      [...npmPackages, ...crates].map(async (item) => ({ ...item, text: await readLicense(item.folder) })),
    ),
    ({ text }) => text,
  );
  const sections = [...packagesByText].map(([text, packages]) => {
    const names = packages.map(({ name, version, license, url }) => `${name} ${version} (${license}) ${url}`).sort();
    return `${names.join("\n")}\n\n${text || "These packages come without a license text. Their license is named above."}`;
  });

  await writeFile(
    output,
    [
      "DevEye includes the software below. The links lead to its source code.",
      ...(node ? [`Node.js ${process.version} https://github.com/nodejs/node\n\n${node}`] : []),
      ...sections.sort(),
    ].join(SEPARATOR) + "\n",
  );
}

// Node's Windows installer leaves its license out, so it comes from the source of the same version.
async function nodeLicense(): Promise<string> {
  const response = await fetch(`https://raw.githubusercontent.com/nodejs/node/${process.version}/LICENSE`);
  if (!response.ok) throw new Error(`Can't get the license of Node.js ${process.version}: ${response.status}`);
  return (await response.text()).trim();
}

async function findNpmPackages(): Promise<TPackage[]> {
  const licenses = await readJson<TPnpmLicenses>("pnpm --filter web --filter agent licenses list --prod --json");

  const packages = Object.entries(licenses).flatMap(([license, licensed]) =>
    licensed.flatMap(({ name, versions, paths }) =>
      paths.map((folder, index) => ({
        name,
        version: versions[index],
        license,
        url: `https://www.npmjs.com/package/${name}`,
        folder,
      })),
    ),
  );

  return [...packages, ...findNodePtyPrograms(packages)];
}

// node-pty ships these Windows programs inside its own package, so pnpm doesn't list them.
function findNodePtyPrograms(packages: TPackage[]): TPackage[] {
  const nodePty = packages.find(({ name }) => name === "node-pty");
  if (!nodePty) throw new Error("Can't find node-pty. Run pnpm install first.");

  const version = `from node-pty ${nodePty.version}`;
  return [
    {
      name: "winpty",
      version,
      license: "MIT",
      url: "https://github.com/rprichard/winpty",
      folder: join(nodePty.folder, "deps", "winpty"),
    },
    // Its MIT license, with Microsoft's copyright, is part of node-pty's own license file.
    {
      name: "ConPTY and OpenConsole",
      version,
      license: "MIT",
      url: "https://github.com/microsoft/terminal",
      folder: nodePty.folder,
    },
  ];
}

async function findCrates(): Promise<TPackage[]> {
  const { stdout: host } = await promisify(exec)("rustc --print host-tuple");
  const { packages, resolve } = await readJson<TCargoMetadata>(
    `cargo metadata --locked --format-version 1 --filter-platform ${host.trim()} --manifest-path apps/desktop/src-tauri/Cargo.toml`,
  );
  const nodes = new Map(resolve.nodes.map((node) => [node.id, node]));
  const shipped = new Set([resolve.root]);

  // A set also visits what is added on the way. Build and test dependencies have a kind and don't ship.
  for (const id of shipped) {
    for (const { pkg, dep_kinds } of nodes.get(id)?.deps ?? []) {
      if (dep_kinds.some(({ kind }) => kind === null)) shipped.add(pkg);
    }
  }

  return packages
    .filter(({ id }) => shipped.has(id) && id !== resolve.root)
    .map(({ name, version, license, manifest_path }) => ({
      name,
      version,
      license: license ?? "see below",
      url: `https://crates.io/crates/${name}/${version}`,
      folder: dirname(manifest_path),
    }));
}

async function readLicense(folder: string): Promise<string> {
  const entries = await readdir(folder, { withFileTypes: true });
  const files = entries.filter((entry) => entry.isFile() && LICENSE_FILE.test(entry.name)).map(({ name }) => name);
  const texts = await Promise.all(files.sort().map((file) => readFile(join(folder, file), "utf8")));

  return texts.map((text) => text.replaceAll("\r\n", "\n").trim()).join("\n\n---\n\n");
}

async function readJson<T>(command: string): Promise<T> {
  const { stdout } = await promisify(exec)(command, { cwd: REPOSITORY, maxBuffer: 100_000_000 });
  return JSON.parse(stdout) as T;
}
