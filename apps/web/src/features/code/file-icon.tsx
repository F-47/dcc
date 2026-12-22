import { cn } from "cn";
import {
  Container,
  Database,
  File,
  FileArchive,
  FileBadge,
  FileCode,
  FileCog,
  FileImage,
  FileJson,
  FileKey2,
  FileLock,
  FileSpreadsheet,
  FileTerminal,
  FileText,
  FileType,
  GitBranch,
  type LucideIcon,
} from "lucide-react";

type TFileKind = { icon: LucideIcon; color: string };

const KINDS = {
  typescript: { icon: FileCode, color: "text-sky-600 dark:text-sky-400" },
  javascript: { icon: FileCode, color: "text-yellow-600 dark:text-yellow-400" },
  markup: { icon: FileCode, color: "text-orange-600 dark:text-orange-400" },
  python: { icon: FileCode, color: "text-blue-600 dark:text-blue-400" },
  rust: { icon: FileCode, color: "text-orange-700 dark:text-orange-300" },
  go: { icon: FileCode, color: "text-cyan-600 dark:text-cyan-400" },
  json: { icon: FileJson, color: "text-amber-600 dark:text-amber-400" },
  config: { icon: FileCog, color: "text-violet-600 dark:text-violet-400" },
  style: { icon: FileType, color: "text-pink-600 dark:text-pink-400" },
  docs: { icon: FileText, color: "text-sky-700 dark:text-sky-300" },
  image: { icon: FileImage, color: "text-emerald-600 dark:text-emerald-400" },
  data: { icon: Database, color: "text-teal-600 dark:text-teal-400" },
  shell: { icon: FileTerminal, color: "text-lime-600 dark:text-lime-400" },
  sheet: { icon: FileSpreadsheet, color: "text-green-600 dark:text-green-400" },
  archive: { icon: FileArchive, color: "text-stone-600 dark:text-stone-400" },
  secret: { icon: FileKey2, color: "text-yellow-600 dark:text-yellow-400" },
  lock: { icon: FileLock, color: "text-muted-foreground" },
  git: { icon: GitBranch, color: "text-orange-600 dark:text-orange-400" },
  docker: { icon: Container, color: "text-sky-600 dark:text-sky-400" },
  license: { icon: FileBadge, color: "text-amber-600 dark:text-amber-400" },
  plain: { icon: File, color: "text-muted-foreground" },
} satisfies Record<string, TFileKind>;

const NAME_KINDS: Record<string, TFileKind> = {
  "pnpm-lock.yaml": KINDS.lock,
  "package-lock.json": KINDS.lock,
  "yarn.lock": KINDS.lock,
  "bun.lock": KINDS.lock,
  "cargo.lock": KINDS.lock,
  dockerfile: KINDS.docker,
  ".dockerignore": KINDS.docker,
  license: KINDS.license,
  "license.md": KINDS.license,
};

const EXTENSION_KINDS: Record<string, TFileKind> = {
  ...Object.fromEntries(["ts", "tsx", "mts", "cts"].map((ext) => [ext, KINDS.typescript])),
  ...Object.fromEntries(["js", "jsx", "mjs", "cjs"].map((ext) => [ext, KINDS.javascript])),
  ...Object.fromEntries(["html", "vue", "svelte", "astro", "xml"].map((ext) => [ext, KINDS.markup])),
  ...Object.fromEntries(["json", "jsonc", "json5"].map((ext) => [ext, KINDS.json])),
  ...Object.fromEntries(["yml", "yaml", "toml", "ini", "conf", "cfg"].map((ext) => [ext, KINDS.config])),
  ...Object.fromEntries(["css", "scss", "sass", "less"].map((ext) => [ext, KINDS.style])),
  ...Object.fromEntries(["md", "mdx", "txt", "rst"].map((ext) => [ext, KINDS.docs])),
  ...Object.fromEntries(["png", "jpg", "jpeg", "gif", "svg", "webp", "avif", "ico"].map((ext) => [ext, KINDS.image])),
  ...Object.fromEntries(["sql", "prisma", "db", "sqlite"].map((ext) => [ext, KINDS.data])),
  ...Object.fromEntries(["sh", "bash", "zsh", "ps1", "bat", "cmd"].map((ext) => [ext, KINDS.shell])),
  ...Object.fromEntries(["csv", "tsv", "xlsx"].map((ext) => [ext, KINDS.sheet])),
  ...Object.fromEntries(["zip", "tar", "gz", "tgz", "7z"].map((ext) => [ext, KINDS.archive])),
  py: KINDS.python,
  rs: KINDS.rust,
  go: KINDS.go,
  lock: KINDS.lock,
  pem: KINDS.secret,
  key: KINDS.secret,
};

function fileKindOf(name: string): TFileKind {
  const lower = name.toLowerCase();

  if (lower in NAME_KINDS) return NAME_KINDS[lower];
  if (lower.startsWith(".env")) return KINDS.secret;
  if (lower.startsWith(".git")) return KINDS.git;
  if (/^\.[\w-]*rc$/.test(lower) || /^\.[\w-]*ignore$/.test(lower) || lower === ".editorconfig") return KINDS.config;

  return EXTENSION_KINDS[lower.split(".").at(-1) ?? ""] ?? KINDS.plain;
}

type Props = {
  name: string;
};

function FileIcon({ name }: Props) {
  const { icon: Icon, color } = fileKindOf(name);

  return <Icon className={cn("size-4 shrink-0", color)} aria-hidden />;
}

export default FileIcon;
