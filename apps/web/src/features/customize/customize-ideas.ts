export const CUSTOMIZE_IDEAS = [
  {
    label: "Focus mode",
    request:
      "Make a focus mode: calm dark blue colors, only Projects, Dev Servers and AI in the main sidebar, no sidebar, just a menu button, and an almost empty bottom bar with just my command buttons and the theme switch.",
  },
  {
    label: "Retro terminal",
    request:
      "Make DevEye look like an old green terminal: near-black background, green text and borders, square corners, a typewriter font and only icons in the menu. Give the light theme a matching paper-and-ink look. Keep all text easy to read.",
  },
  {
    label: "Ice",
    request:
      "Make DevEye look like ice: a frosty blue see-through background, very round corners, and the menu along the top instead of a sidebar. Do it for the light and the dark theme.",
  },
  {
    label: "Git toolbar",
    request:
      "Turn the bottom bar into a Git toolbar with buttons for status, pull, push, the last 15 commits as a graph, and a summary of my uncommitted changes. Put Git first in the project sidebar.",
  },
  {
    label: "Shortcuts",
    request:
      "Give me keyboard shortcuts: Ctrl+1 to Ctrl+5 for the first five pages in my main sidebar, one to open the terminal, one to go to a terminal that needs me, and one for each of my command buttons.",
  },
  {
    label: "Match my project",
    request:
      "Ask me for a project folder, read its package.json, and add buttons for the scripts I would use every day, such as dev, test, lint and build. Use the right package manager and a fitting icon for each one.",
  },
  {
    label: "Morning panel",
    request:
      "Add a panel to my dashboard for the start of my day: my commit streak, projects with work I haven't pushed, overdue todos and dev servers that are running. Each one opens its page when I click it.",
  },
] as const;
