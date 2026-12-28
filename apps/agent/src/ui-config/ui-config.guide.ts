import { UI_COLORS } from '@dcc/shared';

const colorNames = UI_COLORS.map((name) => `\`${name}\``).join(', ');

export const UI_GUIDE = `# Changing how DCC looks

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

- Colors: ${colorNames}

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
  "radius": 0.5
}
\`\`\`
`;
