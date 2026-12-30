import { AI_TOOL_IDS, AI_TOOL_NAMES, type TAiToolId, type TSkill, type TSkillSyncPlan } from "@deveye/shared";
import { pluralize } from "@/utils/pluralize";

export function missingTools(skill: TSkill): TAiToolId[] {
  return skill.synced ? [] : AI_TOOL_IDS.filter((tool) => !skill.tools.includes(tool));
}

const toolList = new Intl.ListFormat("en", { type: "conjunction" });

export function toolNames(tools: TAiToolId[]): string {
  return toolList.format(tools.map((tool) => AI_TOOL_NAMES[tool]));
}

export function describeSyncResult(plan: TSkillSyncPlan): string {
  const linked = plan.links.length === 0 ? "Nothing new to link" : `Created ${pluralize(plan.links.length, "link")}`;
  const skipped =
    plan.conflicts.length > 0 ? `, skipped ${plan.conflicts.length} that clash with another skill's name` : "";

  return `${linked}${skipped}.`;
}
