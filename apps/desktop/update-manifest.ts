import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const RELEASES = "https://github.com/F-47/deveye/releases/download";
const PLATFORMS = [
  { platform: "windows-x86_64", ending: "-setup.exe" },
  { platform: "linux-x86_64-appimage", ending: ".AppImage" },
  { platform: "linux-x86_64-deb", ending: ".deb" },
  { platform: "linux-x86_64-rpm", ending: ".rpm" },
];

const [tag, folder] = process.argv.slice(2);
const files = readdirSync(folder);

const platforms = PLATFORMS.map(({ platform, ending }) => {
  const name = files.find((file) => file.endsWith(ending));
  if (!name) throw new Error(`No ${ending} file in ${folder}`);

  const signature = readFileSync(join(folder, `${name}.sig`), "utf8").trim();
  return [platform, { signature, url: `${RELEASES}/${tag}/${encodeURIComponent(name)}` }];
});

writeFileSync(
  join(folder, "latest.json"),
  JSON.stringify({ version: tag.slice(1), platforms: Object.fromEntries(platforms) }, null, 2),
);
