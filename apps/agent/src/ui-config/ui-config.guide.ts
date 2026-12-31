import {
  BAR_SIZES,
  FLOATING_CORNERS,
  HOME_PAGES,
  LAYOUT_BARS_MAX,
  LAYOUT_HEIGHT_MAX,
  LAYOUT_ITEMS,
  LAYOUT_WIDTH_MAX,
  NAVIGATION_STYLES,
  PREVIOUS_LOOK,
  PROJECT_PAGES,
  SHORTCUT_ACTIONS,
  STATUS_BAR_ITEMS,
  UI_COLORS,
  UI_COMMAND_ICONS,
  UI_COMMANDS_MAX,
  UI_FONTS,
} from '@deveye/shared';

const list = (values: readonly string[]) =>
  values.map((value) => `\`${value}\``).join(', ');

export function describeUiTask(request: string): string {
  const task = request
    ? `Then do what the user asks:\n\n${request}`
    : 'Then ask the user what they want to change, with two or three short examples, and do it.';

  return `Read AGENTS.md in the current folder. It explains how to change DevEye, the app this terminal runs in. ${task}\n`;
}

export const UI_GUIDE = `# Changing DevEye

DevEye reads \`ui.json\` and \`ui.css\` in this folder and applies them as soon as they are saved. Nothing needs a rebuild or a restart. Use \`ui.json\` for the settings below, \`ui.css\` for any other change of the look, and a mod for something new, like a page or a panel: read \`MODS.md\` before writing one.

- Edit only \`ui.json\`, \`ui.css\`, \`looks\` and \`mods\`. DevEye rewrites this guide, \`MODS.md\` and \`ui.schema.json\` when it starts.
- Read \`ui.json\` and \`ui.css\` first and keep what is already there.
- After saving, wait a second and look for \`ui.error\`. If it exists, DevEye refused a file, kept the last good look, and wrote the reason there. Fix it until \`ui.error\` is gone.
- Every setting is optional. Remove one to get DevEye's own value back. Delete \`ui.json\` and \`ui.css\` to reset everything.
- If a change makes DevEye unusable, Ctrl+Alt+Shift+R brings its own look back and saves the broken one as "${PREVIOUS_LOOK}".

## Talking to the user

They see the change the moment you save, and many of them don't write code. Write like a friend who just redecorated their room:

- One or two short, warm sentences about how DevEye feels now, like "Your DevEye is frozen over. The menu moved to the top, so your projects have more room."
- Leave out setting names, file names, color values, checks and lists of what you changed. Explain them only if they ask.
- End with one short question: keep it as a look under a name you suggest, or change something. Save the look yourself if they say yes.
- After a big change of the look, add that Ctrl+Alt+Shift+R brings the old DevEye back. It doesn't undo mods, so after adding one, say that it can be deleted in Settings instead.
- Still say plainly when something couldn't be done, or when a new button will run a command.

## Settings

| Setting | What it does |
| --- | --- |
| \`colors.dark\`, \`colors.light\` | Colors for each theme. Hex, \`rgb()\`, \`hsl()\` or \`oklch()\` only. |
| \`radius\` | Corner roundness in rem, from 0 to 1.5. DevEye uses 0.625. |
| \`navigation\` | Where the menu is. See below. |
| \`layout\` | The whole window, bar by bar. See below. |
| \`floating\` | Mods that float above a corner of the page. See below. |
| \`font\` | Font of the whole app: ${list(UI_FONTS)}. |
| \`glass.dark\`, \`glass.light\` | Two to four colors that blend across the window background. Cards and bars become see-through on top of it. |
| \`sidebar.order\` | Pages of the main sidebar, first to last. Pages left out follow in their usual order. |
| \`sidebar.hidden\` | Pages to hide from the main sidebar. \`settings\` can't be hidden. |
| \`projectSidebar.order\`, \`projectSidebar.hidden\` | The same for the sidebar inside a project. |
| \`statusBar.left\`, \`statusBar.right\` | Items on each side of the bottom bar. If you set one side, set both: an item in neither list is hidden. |
| \`commands\` | Buttons that run a command. See below. |
| \`shortcuts\` | Keyboard shortcuts. See below. |

- Colors: ${list(UI_COLORS)}
- Main sidebar pages: ${list(HOME_PAGES)}
- Project sidebar pages: ${list(PROJECT_PAGES)}
- Status bar items: ${list(STATUS_BAR_ITEMS)}

## Menu styles

\`navigation\` is one of ${list(NAVIGATION_STYLES)}:

- \`sidebar\`: the usual sidebar on the left.
- \`icons\`: a narrow bar on the left with only icons.
- \`top\`: no sidebar, the menu runs along the top.
- \`menu\`: no sidebar, the menu opens from a button.

\`sidebar\` and \`projectSidebar\` set the pages and their order in every style. Small windows always use the button.

## Your own layout

\`navigation\` is enough for a simple change of the menu. For anything else, like two sidebars, the bottom bar at the top or a panel on the right, use \`layout\`. It replaces the sidebar, the top bar and the bottom bar with your own list of up to ${LAYOUT_BARS_MAX} bars, and \`navigation\` and \`statusBar\` then only count in small windows.

\`\`\`json
{
  "layout": [
    { "side": "top", "size": 44, "items": ["logo", "breadcrumb", "space", "waiting", "theme"] },
    { "side": "left", "size": 56, "items": ["menu"] },
    { "side": "right", "size": 280, "items": ["terminals", "mod:notes"] },
    { "side": "bottom", "items": ["git-account", "space", "commands", "editor"] }
  ],
  "floating": [{ "mod": "timer", "corner": "bottom-right", "width": 220, "height": 120 }]
}
\`\`\`

- Bars are placed from the outside in: the first one gets the full side of the window, and each next one fits in what is left. Here the top bar runs above the two side bars, and the bottom bar sits between them. The page fills the rest.
- \`size\` is the width of a left or right bar and the height of a top or bottom one, in pixels:
${Object.entries(BAR_SIZES)
  .map(
    ([side, { usual, min, max }]) =>
      `  - \`${side}\`: ${min} to ${max}, usually ${usual}`,
  )
  .join('\n')}
- Together, left and right bars take up to ${LAYOUT_WIDTH_MAX} pixels, and top and bottom bars up to ${LAYOUT_HEIGHT_MAX}.
- Items: ${list(LAYOUT_ITEMS)}, or \`mod:\` followed by the name of a mod's folder. They follow each other from left to right or top to bottom.
- \`menu\` is needed in one bar. It shows names in a side bar from 160 pixels, and only icons in a narrower one. \`terminals\` is a list in a wide side bar and buttons elsewhere. \`space\` pushes what follows to the other end. \`waiting\` shows only when a terminal needs the user, so always place it. \`breadcrumb\` shows only inside projects.
- An item in no bar isn't shown. That also counts for mods with the place \`sidebar\` or \`status-bar\`: place them again with \`mod:\`.
- A mod in a side bar is as high as its \`height\`, or as the bar if it's alone there. In a top or bottom bar it is as wide as its \`width\`.
- \`floating\` works with and without \`layout\`. Corners: ${list(FLOATING_CORNERS)}. A floating mod covers part of the page, so keep it small.
- Windows narrower than 1024 pixels show DevEye's usual layout, without floating mods.

## Your own styles: ui.css

\`ui.css\` is normal CSS for the whole app. It wins over DevEye's styles without \`!important\`. Create the file if it isn't there. Use it for what \`ui.json\` can't do: sizes, spacing, shadows, borders, backgrounds, animations, moving or hiding parts.

Select these names. They stay the same between versions, and the other class names don't:

| Selector | Part |
| --- | --- |
| \`[data-ui="sidebar"]\` | The sidebar, or the bar with only icons |
| \`[data-ui="menu"]\` | The list of pages, in every menu style |
| \`[data-ui="menu-item"]\` | One page in it. The open one also has \`[aria-current="page"]\` |
| \`[data-ui="terminals"]\` | The list of terminals in the sidebar |
| \`[data-ui="header"]\` | The bar at the top |
| \`[data-ui="content"]\` | The page. \`data-page\` holds its address, like \`[data-page="/settings"]\` |
| \`[data-ui="status-bar"]\` | The bar at the bottom |
| \`[data-ui="bar"]\` | A bar of your own \`layout\`. \`data-side\` holds its side, like \`[data-side="left"]\` |
| \`[data-ui="mod"]\` | A mod. \`data-mod\` holds the name of its folder |
| \`[data-slot="button"]\`, \`[data-slot="input"]\`, \`[data-slot="card"]\`, \`[data-slot="badge"]\`, \`[data-slot="dialog-content"]\`, \`[data-slot="dropdown-menu-content"]\` | Common parts |
| \`.bg-card\` | Every panel and list |

- Use the color variables, like \`var(--primary)\` and \`var(--card)\`, so both themes work. \`:root.dark\` and \`:root.light\` select one theme.
- \`--status-bar-height\` and \`--navigation-width\` set those sizes. Change the variable on \`:root\`, not only the element, because other parts use them too.
- Pictures and fonts have to be inside the file as \`data:\` addresses. DevEye never loads anything from the internet, and refuses \`@import\`.
- Keep animations small, and put them in \`@media (prefers-reduced-motion: no-preference)\`.
- Never hide or cover dialogs, the terminal or the text of a command, because the user decides there.

## Command buttons

Each entry of \`commands\` adds a button to the status bar, up to ${UI_COMMANDS_MAX}. The command runs in a DevEye terminal.

- \`id\`: lowercase letters, digits and dashes. Each command needs its own.
- \`label\`: the button's name, up to 24 characters.
- \`run\`: the command, on one line. It runs in Command Prompt on Windows and Bash on Linux.
- \`folder\`, optional: where to run it, as \`~\`, \`~/tools\` or a full path. With a folder, the button shows on every page and always runs there. Without one, it shows only inside a project and runs in that project's folder.
- \`icon\`, optional: ${list(UI_COMMAND_ICONS)}

If \`statusBar\` is set, add \`commands\` to one of its sides, or the buttons stay hidden.

Add only commands the user asked for. DevEye shows the user the exact commands of all new buttons and asks once before the first run, and again when a button's name, command or folder changes. Tell the user what each command does, and never put passwords or keys in one: this file is plain text.

## Keyboard shortcuts

\`shortcuts\` maps keys to an action, like \`{ "Ctrl+1": "home:projects", "Ctrl+Shift+T": "command:run-tests" }\`. They work everywhere in DevEye, also while typing in a terminal.

- Keys: \`Ctrl\` with a digit, \`Ctrl+Shift\` with a letter or digit, \`Alt\` with a letter or digit, or \`F1\` to \`F10\`. Write them exactly like that, with capital letters. Not allowed: \`Ctrl\` with only a letter, \`Ctrl+Shift+C\`, \`Ctrl+Shift+V\` and \`F5\`.
- Actions: ${list(SHORTCUT_ACTIONS)}, or \`command:\` followed by the \`id\` of a command button.
- \`terminal\` opens or lowers the terminal. \`next-waiting\` opens a terminal that waits for the user. \`project:\` actions need an open project.
- \`Alt\` with a letter can hide a shortcut of the AI tool in the terminal, so prefer \`Ctrl+Shift\` or digits.
- When DevEye runs in a browser, the browser keeps some keys for itself, such as \`Ctrl+Shift+T\` and \`Ctrl+1\`.

## Saved looks

The \`looks\` folder holds looks the user can switch between in DevEye's Settings, one file each, like \`looks/Ocean.json\`. The file name is the name the user sees: letters, numbers, spaces and dashes, up to 40 characters.

- A look can have its own styles in a second file with the same name, like \`looks/Ocean.css\`.
- A look uses the same settings as \`ui.json\`, without \`commands\` and \`shortcuts\`. DevEye ignores those in a look, and the user's buttons and keys stay when they switch.
- To switch to a look, copy its settings into \`ui.json\`, keep \`commands\` and \`shortcuts\`, and copy its CSS file to \`ui.css\`. Without a CSS file, delete \`ui.css\`.
- Before replacing a look the user may want back, save it as a look first.
- After saving a look, wait a second and check \`looks.error\`. If it exists, it lists the looks DevEye refused and why.

## Choosing colors

- A \`-foreground\` color is the text on top of the color it is named after. Change them together and keep a contrast of at least 4.5 to 1.
- \`background\`, \`card\` and \`popover\` are layers. In the dark theme each one is slightly lighter than the one below it.
- Set \`primary\` and \`ring\` to the same color. \`primary\` is for main buttons and icons, \`ring\` for the keyboard focus outline.
- The selected page in the sidebar uses \`sidebar-accent\` and \`sidebar-accent-foreground\`. Tint them to match a new \`primary\`.
- With \`glass\`, use colors close to \`background\` so text stays easy to read, and set it for both themes.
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
