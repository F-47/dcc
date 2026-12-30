import { Bot, CircleUserRound, FolderKanban, Palette, Server, SquareTerminal, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { AccountsPreview, CustomizePreview, ProjectPreview, ServersPreview, TerminalsPreview } from "./tour-previews";

type TTourStep = {
  title: string;
  description: string;
  icon: LucideIcon;
  preview: ReactNode | "tool-choice";
  tips: string[];
};

export const TOUR_STEPS: TTourStep[] = [
  {
    title: "Start with your projects",
    description:
      "A project is a folder on your computer. It stays where it is, and removing it from DevEye never deletes its files.",
    icon: FolderKanban,
    preview: <ProjectPreview />,
    tips: [
      "Go to Projects and click Add project. DevEye finds its language, framework and packages for you.",
      "Open a project to see its Git changes, code, todos, tests and Docker services.",
      "On the Code page, press Ctrl+P to jump to any file.",
    ],
  },
  {
    title: "Run AI tools inside DevEye",
    description: "Claude Code, Codex, OpenCode and Antigravity run in DevEye's own terminal, several at a time.",
    icon: SquareTerminal,
    preview: <TerminalsPreview />,
    tips: [
      "Click + next to Terminals in the sidebar to start one.",
      "The colored dot shows what each one is doing. DevEye tells you when one finishes or needs an answer.",
      "Give your AI tool a list of todos or a failing test, and it starts working on it.",
    ],
  },
  {
    title: "Choose your default AI tool",
    description: "DevEye uses it to write project summaries, work on todos and fix failing tests.",
    icon: Bot,
    preview: "tool-choice",
    tips: [
      "DevEye starts this tool unless you choose another one.",
      "Leave the model empty to use the tool's own.",
      "Change it any time in Settings, or set a different tool for each task.",
    ],
  },
  {
    title: "Start everything with one click",
    description: "Dev servers run in the background, so you don't need to keep terminal windows open.",
    icon: Server,
    preview: <ServersPreview />,
    tips: [
      "On Dev Servers, pick a script from your package.json, then watch its live logs.",
      "A workflow starts several servers and commands together, even from different projects.",
      "Choose One by one when a step has to wait for the one before it.",
    ],
  },
  {
    title: "Use the right Git account",
    description: "Keep work and personal accounts apart, so you never commit with the wrong name.",
    icon: CircleUserRound,
    preview: <AccountsPreview />,
    tips: [
      "DevEye finds the accounts you already use on this computer. You can also add one yourself.",
      "Open a project and choose its account in the bar at the bottom.",
      "DevEye never asks for your Git password or token.",
    ],
  },
  {
    title: "Make DevEye yours",
    description: "Describe the DevEye you want, and your AI tool changes it while you watch.",
    icon: Palette,
    preview: <CustomizePreview />,
    tips: [
      "Change the colors, hide pages you don't use, or put your favorites first.",
      "Add buttons that run your own commands. DevEye shows you each command before its first run.",
      "Find it in Settings, with ready-made ideas to start from.",
    ],
  },
];
