import { skillUsageName, type TSkill, type TSkillUsage, type TSkillUsageReport } from "@deveye/shared";
import { formatRelativeTime } from "@/utils/date";
import { pluralize } from "@/utils/pluralize";

export function findSkillUsage(skill: TSkill, report: TSkillUsageReport | undefined): TSkillUsage | null {
  return report?.skills[skillUsageName(skill.name)] ?? null;
}

export function describeSkillUsage(usage: TSkillUsage | null): string {
  if (!usage) return "Not used";

  const lastUsed = usage.lastUsedAt ? ` · last ${formatRelativeTime(usage.lastUsedAt)}` : "";

  return `${pluralize(usage.total, "use")}${lastUsed}`;
}
