import type { TEditorId } from '@deveye/shared';

export type TLineSyntax = 'goto' | 'suffix' | 'flag';

export type TKnownEditor = {
  id: TEditorId;
  name: string;
  command: string;
  lineSyntax: TLineSyntax;
  windowsExe: string;
  windowsFolders: string[];
  macApp: string;
  projectMarkers: string[];
};

function jetBrains(
  id: TEditorId,
  name: string,
  command: string,
  overrides: Partial<TKnownEditor> = {},
): TKnownEditor {
  return {
    id,
    name,
    command,
    lineSyntax: 'flag',
    windowsExe: `${command}64.exe`,
    windowsFolders: [name],
    macApp: name,
    projectMarkers: ['.idea'],
    ...overrides,
  };
}

export const KNOWN_EDITORS: TKnownEditor[] = [
  {
    id: 'vscode',
    name: 'VS Code',
    command: 'code',
    lineSyntax: 'goto',
    windowsExe: 'Code.exe',
    windowsFolders: ['Microsoft VS Code'],
    macApp: 'Visual Studio Code',
    projectMarkers: ['.vscode'],
  },
  {
    id: 'vscode-insiders',
    name: 'VS Code Insiders',
    command: 'code-insiders',
    lineSyntax: 'goto',
    windowsExe: 'Code - Insiders.exe',
    windowsFolders: ['Microsoft VS Code Insiders'],
    macApp: 'Visual Studio Code - Insiders',
    projectMarkers: ['.vscode'],
  },
  {
    id: 'cursor',
    name: 'Cursor',
    command: 'cursor',
    lineSyntax: 'goto',
    windowsExe: 'Cursor.exe',
    windowsFolders: ['cursor'],
    macApp: 'Cursor',
    projectMarkers: ['.cursor', '.vscode'],
  },
  {
    id: 'windsurf',
    name: 'Windsurf',
    command: 'windsurf',
    lineSyntax: 'goto',
    windowsExe: 'Windsurf.exe',
    windowsFolders: ['Windsurf'],
    macApp: 'Windsurf',
    projectMarkers: ['.windsurf', '.vscode'],
  },
  {
    id: 'zed',
    name: 'Zed',
    command: 'zed',
    lineSyntax: 'suffix',
    windowsExe: 'Zed.exe',
    windowsFolders: ['Zed'],
    macApp: 'Zed',
    projectMarkers: ['.zed'],
  },
  {
    id: 'sublime',
    name: 'Sublime Text',
    command: 'subl',
    lineSyntax: 'suffix',
    windowsExe: 'subl.exe',
    windowsFolders: ['Sublime Text'],
    macApp: 'Sublime Text',
    projectMarkers: ['*.sublime-project'],
  },
  jetBrains('webstorm', 'WebStorm', 'webstorm'),
  jetBrains('idea', 'IntelliJ IDEA', 'idea'),
  jetBrains('pycharm', 'PyCharm', 'pycharm'),
  jetBrains('rider', 'Rider', 'rider', {
    windowsFolders: ['JetBrains Rider'],
    projectMarkers: ['*.sln', '.idea'],
  }),
  jetBrains('phpstorm', 'PhpStorm', 'phpstorm'),
  jetBrains('goland', 'GoLand', 'goland'),
  jetBrains('clion', 'CLion', 'clion'),
  jetBrains('rubymine', 'RubyMine', 'rubymine'),
];
