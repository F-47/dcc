import {
  HOME_PAGES,
  PROJECT_PAGES,
  STATUS_BAR_ITEMS,
  UI_COLORS,
  UI_COMMAND_ICONS,
  UI_COMMANDS_MAX,
} from '@dcc/shared';

const list = (values: readonly string[]) =>
  values.map((value) => `\`${value}\``).join(', ');

export function describeUiTask(request: string): string {
  const task = request
    ? `Then do what the user asks:\n\n${request}`
    : 'Then ask the user what they want to change, with two or three short examples, and do it.';

  return `Read AGENTS.md in the current folder. It explains how to change DCC, the app this terminal runs in. ${task}\n`;
}

export const UI_GUIDE = `# Changing DCC

DCC reads \`ui.json\` in this folder and applies it as soon as it is saved. Nothing needs a rebuild or a restart.

- Edit only \`ui.json\`. DCC rewrites this guide and \`ui.schema.json\` when it starts.
- Read \`ui.json\` first and keep the settings that are already there.
- After saving, wait a second and look for \`ui.error\`. If it exists, DCC refused the file, kept the last good look, and wrote the reason there. Fix it until \`ui.error\` is gone.
- Every setting is optional. Remove one to get DCC's own value back. Delete \`ui.json\` to reset everything.

## Settings

| Setting | What it does |
| --- | --- |
| \`colors.dark\`, \`colors.light\` | Colors for each theme. Hex, \`rgb()\`, \`hsl()\` or \`oklch()\` only. |
| \`radius\` | Corner roundness in rem, from 0 to 1.5. DCC uses 0.625. |
| \`sidebar.order\` | Pages of the main sidebar, first to last. Pages left out follow in their usual order. |
| \`sidebar.hidden\` | Pages to hide from the main sidebar. \`settings\` can't be hidden. |
| \`projectSidebar.order\`, \`projectSidebar.hidden\` | The same for the sidebar inside a project. |
| \`statusBar.left\`, \`statusBar.right\` | Items on each side of the bottom bar. If you set one side, set both: an item in neither list is hidden. |
| \`commands\` | Buttons that run a command. See below. |

- Colors: ${list(UI_COLORS)}
- Main sidebar pages: ${list(HOME_PAGES)}
- Project sidebar pages: ${list(PROJECT_PAGES)}
- Status bar items: ${list(STATUS_BAR_ITEMS)}

## Command buttons

Each entry of \`commands\` adds a button to the status bar, up to ${UI_COMMANDS_MAX}. The command runs in a DCC terminal.

- \`id\`: lowercase letters, digits and dashes. Each command needs its own.
- \`label\`: the button's name, up to 24 characters.
- \`run\`: the command, on one line. It runs in Command Prompt on Windows and Bash on Linux.
- \`folder\`, optional: where to run it, as \`~\`, \`~/tools\` or a full path. With a folder, the button shows on every page and always runs there. Without one, it shows only inside a project and runs in that project's folder.
- \`icon\`, optional: ${list(UI_COMMAND_ICONS)}

If \`statusBar\` is set, add \`commands\` to one of its sides, or the buttons stay hidden.

Add only commands the user asked for. DCC shows the user the exact commands of all new buttons and asks once before the first run, and again when a button's name, command or folder changes. Tell the user what each command does, and never put passwords or keys in one: this file is plain text.

## Choosing colors

- A \`-foreground\` color is the text on top of the color it is named after. Change them together and keep a contrast of at least 4.5 to 1.
- \`background\`, \`card\` and \`popover\` are layers. In the dark theme each one is slightly lighter than the one below it.
- Set \`primary\` and \`ring\` to the same color. \`primary\` is for main buttons and icons, \`ring\` for the keyboard focus outline.
- The selected page in the sidebar uses \`sidebar-accent\` and \`sidebar-accent-foreground\`. Tint them to match a new \`primary\`.
- Change both themes unless you were asked for one.

## Example

\`\`\`json
{
  "$schema": "./ui.schema.json",
  "colors": {
    "dark": { "primary": "#14b8a6", "primary-foreground": "#04211d", "ring": "#14b8a6" },
    "light": { "primary": "#0f766e", "primary-foreground": "#ffffff", "ring": "#0f766e" }
  },
  "sidebar": { "order": ["projects", "dev-servers"], "hidden": ["ssh"] },
  "statusBar": { "left": ["agent", "git-account"], "right": ["commands", "editor"] },
  "commands": [{ "id": "run-tests", "label": "Run tests", "icon": "flask", "run": "pnpm test" }]
}
\`\`\`
`;
