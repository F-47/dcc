import type { CSSProperties } from "react";
import { bundledLanguages, createHighlighter, type BundledLanguage, type Highlighter } from "shiki";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";

export type TCodeToken = {
  content: string;
  style?: CSSProperties;
};

const THEMES = { light: "github-light", dark: "github-dark" } as const;
const FILE_NAME_LANGUAGES: Record<string, BundledLanguage> = {
  dockerfile: "docker",
  makefile: "make",
  ".prettierrc": "json",
  ".babelrc": "json",
  ".eslintrc": "json",
  ".swcrc": "json",
  ".gitattributes": "ini",
  ".npmrc": "ini",
  ".editorconfig": "ini",
};
const EXTENSION_LANGUAGES: Record<string, BundledLanguage> = {
  svg: "xml",
};

const ENV_FILE_NAME = /^\.env(\.[\w-]+)?(\.local)?$/;
const IGNORE_FILE_NAME = /^\.[\w-]*ignore$/;

let highlighter: Promise<Highlighter> | null = null;

function getHighlighter() {
  highlighter ??= createHighlighter({
    themes: [THEMES.light, THEMES.dark],
    langs: [],
    engine: createJavaScriptRegexEngine({ forgiving: true }),
  });

  return highlighter;
}

export function detectLanguage(path: string): BundledLanguage | null {
  const name = (path.split("/").at(-1) ?? "").toLowerCase();
  if (name in FILE_NAME_LANGUAGES) return FILE_NAME_LANGUAGES[name];
  if (ENV_FILE_NAME.test(name)) return "dotenv";
  if (IGNORE_FILE_NAME.test(name)) return "ini";

  const extension = name.includes(".") ? (name.split(".").at(-1) ?? "") : "";
  if (extension in EXTENSION_LANGUAGES) return EXTENSION_LANGUAGES[extension];

  return extension in bundledLanguages ? (extension as BundledLanguage) : null;
}

export function splitPlainLines(text: string): TCodeToken[][] {
  return text.split(/\r?\n/).map((content) => [{ content }]);
}

export async function highlightLines(text: string, language: BundledLanguage): Promise<TCodeToken[][]> {
  const instance = await getHighlighter();
  await instance.loadLanguage(language);

  const { tokens } = instance.codeToTokens(text, { lang: language, themes: THEMES, defaultColor: false });

  return tokens.map((line) =>
    line.map((token) => ({ content: token.content, style: token.htmlStyle as CSSProperties | undefined })),
  );
}
