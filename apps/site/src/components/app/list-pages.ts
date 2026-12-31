import {
  Bot,
  Cable,
  CircleUser,
  FolderKanban,
  LayoutDashboard,
  ListOrdered,
  Plug,
  Sparkles,
  Terminal,
  Workflow,
} from "lucide-react";
import type { TListPage } from "./list-page";

export const LIST_PAGES = {
  dashboard: {
    icon: LayoutDashboard,
    category: "Workspace",
    title: "Dashboard",
    description: "Pick up your recent projects where you left off.",
    rows: [
      { title: "storefront", detail: "Opened just now", badges: ["TypeScript", "React"] },
      { title: "bookings-api", detail: "Opened 20 minutes ago", badges: ["TypeScript", "NestJS"] },
      { title: "recipe-box", detail: "Opened yesterday", badges: ["TypeScript", "Next.js"] },
    ],
  },
  projects: {
    icon: FolderKanban,
    category: "Workspace",
    title: "Projects",
    description: "Manage your projects and explore their repositories.",
    action: "Add project",
    rows: [
      { title: "storefront", detail: "~/code/storefront", badges: ["React", "pnpm"] },
      { title: "bookings-api", detail: "~/code/bookings-api", badges: ["NestJS", "npm"] },
      { title: "recipe-box", detail: "~/code/recipe-box", badges: ["Next.js", "pnpm"] },
      { title: "docs-site", detail: "~/code/docs-site", badges: ["Astro", "pnpm"] },
    ],
  },
  ssh: {
    icon: Cable,
    category: "Workspace",
    title: "SSH servers",
    description: "Save your servers once, then connect to them in DevEye's terminal.",
    action: "Add server",
    rowAction: "Connect",
    rows: [
      { title: "Production", detail: "deploy@shop.example.com" },
      { title: "Staging", detail: "deploy@staging.example.com" },
    ],
  },
  commands: {
    icon: Terminal,
    category: "Workspace",
    title: "Commands",
    description: "Manage reusable commands and scripts across your shells.",
    action: "Add command",
    rows: [
      { title: "gs", detail: "git status", badges: ["Alias"] },
      { title: "gp", detail: "git push", badges: ["Alias"] },
      { title: "up", detail: "docker compose up -d", badges: ["Alias"] },
    ],
  },
  workflows: {
    icon: Workflow,
    category: "Automation",
    title: "Workflows",
    description: "Start several scripts and commands, across projects, with one click.",
    action: "New workflow",
    rowAction: "Run",
    rows: [
      { title: "Morning setup", detail: "storefront dev, recipe-box dev", badges: ["All at once"] },
      { title: "Start the shop", detail: "bookings-api start:dev, storefront dev", badges: ["One by one"] },
    ],
  },
  skills: {
    icon: Sparkles,
    category: "AI",
    title: "Skills",
    description: "Skills in your home folder, which every project can use.",
    action: "Install skills",
    rows: [
      { title: "release-notes", detail: "Turns commits into release notes", tools: ["claude-code", "codex"] },
      { title: "write-migration", detail: "Plans database changes you can undo", tools: ["claude-code"] },
      { title: "explain-code", detail: "Explains a file in plain words", tools: ["claude-code", "codex"] },
    ],
  },
  subagents: {
    icon: Bot,
    category: "AI",
    title: "Subagents",
    description: "Helpers your AI tools can hand a task to, each with its own instructions.",
    action: "New subagent",
    rows: [
      { title: "planner", detail: "Plans a feature before any code is written", tools: ["claude-code"] },
      { title: "reviewer", detail: "Reviews changes for bugs and unclear code", tools: ["claude-code"] },
      { title: "test-writer", detail: "Writes tests for new code", tools: ["codex"] },
    ],
  },
  "ai-workflows": {
    icon: ListOrdered,
    category: "AI",
    title: "AI workflows",
    description: "Steps handed to subagents in order and run with one command.",
    action: "New workflow",
    rows: [
      { title: "/ship-feature", detail: "1. planner, 2. builder, 3. reviewer", tools: ["claude-code"] },
      { title: "/fix-bug", detail: "1. planner, 2. builder, 3. test-writer", tools: ["codex"] },
    ],
  },
  mcp: {
    icon: Plug,
    category: "AI",
    title: "MCP servers",
    description: "Servers that give your AI tools extra abilities, and which tools have each one.",
    rows: [
      { title: "deveye", detail: "Lets AI tools use DevEye", tools: ["claude-code", "codex", "opencode"] },
      { title: "github", detail: "Local command", tools: ["claude-code"] },
      { title: "playwright", detail: "Local command", tools: ["claude-code", "codex"] },
    ],
  },
  "git-accounts": {
    icon: CircleUser,
    category: "Version control",
    title: "Git accounts",
    description: "Accounts found on this device or added by you. Choose one per project.",
    action: "Add account",
    rows: [
      { title: "sam-work", detail: "me@work.example", badges: ["storefront", "bookings-api"] },
      { title: "sam", detail: "me@home.example", badges: ["recipe-box"] },
    ],
  },
} satisfies Record<string, TListPage>;
