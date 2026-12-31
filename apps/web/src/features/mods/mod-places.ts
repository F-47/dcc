import type { TModPlace, TUiMod } from "@deveye/shared";
import { COMMAND_ICONS } from "@/features/customize/command-icons";

export const MOD_PLACE_LABELS: Record<TModPlace, string> = {
  page: "In the menu",
  dashboard: "On the dashboard",
  "project-page": "In every project's menu",
  project: "On every project's overview",
  sidebar: "In the sidebar",
  "status-bar": "In the bottom bar",
  layout: "Where your layout puts it",
};

export function toModNavItem({ id, title, icon }: TUiMod, folder: string) {
  return { label: title, href: `${folder}/${id}`, icon: COMMAND_ICONS[icon] };
}
