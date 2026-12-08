import { AI_TOOL_IDS, AI_TOOL_NAMES, type TAiToolId, type TSkill, type TSkillSyncPlan } from "@dcc/shared";
import { pluralize } from "@/utils/pluralize";

export function missingTools(skill: TSkill): TAiToolId[] {
  return skill.synced ? [] : AI_TOOL_IDS.filter((tool) => !skill.tools.includes(tool));
}

export function toolNames(tools: TAiToolId[]): string {
  return tools.map((tool) => AI_TOOL_NAMES[tool]).join(" and ");
}

export function describeSyncResult(plan: TSkillSyncPlan): string {
  const linked = plan.links.length === 0 ? "Nothing new to link" : `Created ${pluralize(plan.links.length, "link")}`;
  const skipped =
    plan.conflicts.length > 0 ? `, skipped ${plan.conflicts.length} that clash with another skill's name` : "";

  return `${linked}${skipped}.`;
}
