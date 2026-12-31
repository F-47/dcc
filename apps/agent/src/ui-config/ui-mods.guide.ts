import {
  MOD_DATA,
  MOD_PLACES,
  REPLACEABLE_PAGES,
  UI_COMMAND_ICONS,
  uiModSchema,
} from '@deveye/shared';

const list = (values: readonly string[]) =>
  values.map((value) => `\`${value}\``).join(', ');

const { title, height, width } = uiModSchema.shape;

export const MODS_GUIDE = `# Writing a mod

A mod adds something new to DevEye, like a page, a panel or a small widget, or shows its own version of a DevEye page. It is a folder in \`mods\`, named with lowercase letters, digits and dashes, with two files:

- \`mods/<name>/mod.json\`: what it is.
- \`mods/<name>/index.html\`: what it shows, with its CSS and JavaScript inside.

DevEye shows it as soon as both files are saved, and reloads it on every save. After saving, wait a second and look for \`mods.error\`. If it exists, it lists the mods DevEye refused and why.

## mod.json

| Setting | What it does |
| --- | --- |
| \`title\` | Its name, up to ${title.maxLength} characters. |
| \`icon\` | One of ${list(UI_COMMAND_ICONS)}. |
| \`place\` | ${list(MOD_PLACES)}. See below. |
| \`replaces\` | Only for a \`page\`: the DevEye page it takes the place of. See below. |
| \`height\` | Height of a panel or sidebar widget in pixels, from ${height.unwrap().minValue} to ${height.unwrap().maxValue}. |
| \`width\` | Width of a status bar widget in pixels, from ${width.unwrap().minValue} to ${width.unwrap().maxValue}. |
| \`reads\` | The data it uses. It gets nothing that isn't listed here. |

## Places

- \`page\`: a page in the main menu, filling the window.
- \`dashboard\`: a panel at the end of the dashboard.
- \`project-page\`: a page in the menu of every project.
- \`project\`: a panel at the end of every project's overview.
- \`sidebar\`: a widget between the menu and the terminals, about 255 pixels wide. With the menu styles \`icons\` and \`top\` there is no room for it, so it doesn't show there.
- \`status-bar\`: a widget in the bottom bar, one line about 30 pixels high. Keep it to a few words or one button. Small windows hide it.
- \`layout\`: nowhere by itself, only where \`layout\` or \`floating\` in \`ui.json\` puts it. See AGENTS.md.

\`replaces\` is one of ${list(REPLACEABLE_PAGES)}. The mod then opens instead of that page, under the same name in the menu. Only do this when the user asks to change or replace the page. DevEye's own page stays at the same address with \`?original\`, like \`/projects?original\`. Add a button to it whenever the mod leaves something out, like adding a project.

## The script

Everything is asynchronous. A call that fails throws an error with a readable message.

- \`deveye.get(name)\` or \`deveye.get(name, { projectId })\`: reads data. It is a snapshot, so ask again to refresh, at most every 5 seconds.
- \`deveye.run(id)\`: presses one of the user's command buttons, by its \`id\` in \`ui.json\`. DevEye asks the user before the first run. A command without \`folder\` only runs inside a project, so give it one.
- \`deveye.project()\`: gives the \`id\` of the open project, or \`null\` outside a project. The mod starts again when the user opens another one.
- \`deveye.open(path)\`: opens a page of DevEye. See the addresses below.
- \`deveye.save(value)\` and \`deveye.load()\`: keep up to 100 KB of the mod's own data in this browser. \`load\` gives \`null\` the first time.

\`run\` and \`open\` only work right after the user clicks in the mod.

## Data

Names for \`reads\` and \`get\`: ${list(MOD_DATA)}. The last four need a \`projectId\`.

- \`projects\`: up to 100 of \`{ id, name, path, group, lastOpenedAt, folderMissing, metadata: { language, framework, packageManager } }\`
- \`recent-projects\`: the last 6 opened, in the same form
- \`dev-servers\`: \`{ id, kind, projectId, projectName, script, command, port, url, status, startedAt }\`. \`status\` is \`STARTING\`, \`RUNNING\`, \`STOPPING\`, \`STOPPED\` or \`CRASHED\`.
- \`stats\`: \`{ heatmap: [{ date, count, level }], commits: { thisWeek, lastWeek }, streak: { current, best }, unsaved: { items: [{ projectId, name, changedFiles, unpushedCommits }], total }, todos: { doneThisWeek, overdue: { items: [{ id, projectId, projectName, title, dueDate }], total } }, languages: [{ language, count }] }\`
- \`git-status\`: \`{ isGitRepository, branch, isClean, ahead, behind, files: [{ status, path }] }\`
- \`git-commits\`: the last 20 of \`{ shortHash, message, author, date }\`
- \`todos\`: \`{ id, title, description, priority, dueDate, isCompleted }\`
- \`docker\`: \`{ engine, services: [{ name, image, state, health, ports: [{ target, published }] }] }\`

## Addresses

- \`/\`, \`/projects\`, \`/stats\`, \`/dev-servers\`, \`/ssh\`, \`/aliases\`, \`/workflows\`, \`/ai\`, \`/ai/skills\`, \`/ai/subagents\`, \`/ai/workflows\`, \`/ai/mcp\`, \`/git-accounts\`, \`/settings\`
- \`/projects/<id>\`, and after it \`/summary\`, \`/code\`, \`/code/<file path>\`, \`/git\`, \`/git/changes\`, \`/git/history\`, \`/todos\`, \`/ai\`, \`/dev-servers\`, \`/tests\`, \`/environment\`
- \`/dev-servers/<server id>/logs\`

## Limits

- A mod runs in a closed frame. It can't reach the internet, files, other mods or the rest of DevEye, and can't open windows or dialogs like \`alert\`. Pictures and fonts have to be \`data:\` addresses.
- It can't change data in DevEye. For actions, add a command button to \`ui.json\` and use \`deveye.run\`, and only if the user asked for that action.
- Text from DevEye, like commit messages, can hold anything. Show it with \`textContent\`, never \`innerHTML\`.

## Looks

The color variables of \`ui.json\` work here too, like \`var(--primary)\`, and follow the user's look by themselves. So do \`--radius\` and \`--font\`. Buttons and inputs are already styled, and there are the classes \`primary\` for a main button, \`card\` for a box and \`muted\` for quiet text.

- Fit any width from 300 pixels up, and show something friendly while loading and when there is nothing to show.
- A mod that only repeats a DevEye page isn't worth it. Bring things together or make them quicker.

## Example

\`mods/running/mod.json\`

\`\`\`json
{ "title": "Running now", "icon": "server", "place": "dashboard", "height": 200, "reads": ["dev-servers"] }
\`\`\`

\`mods/running/index.html\`

\`\`\`html
<div id="list" class="muted">Looking…</div>
<script>
  const list = document.querySelector("#list");

  async function show() {
    const servers = (await deveye.get("dev-servers")).filter(({ status }) => status === "RUNNING");
    list.replaceChildren(
      ...servers.map(({ projectId, projectName, port }) => {
        const button = document.createElement("button");
        button.textContent = \`\${projectName} on \${port}\`;
        button.onclick = () => deveye.open(\`/projects/\${projectId}/dev-servers\`);
        return button;
      }),
    );
    if (servers.length === 0) list.textContent = "Nothing is running. Enjoy the quiet.";
  }

  show();
  setInterval(show, 10000);
</script>
\`\`\`
`;
