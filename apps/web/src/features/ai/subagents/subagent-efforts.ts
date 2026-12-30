import { CLAUDE_EFFORTS, type TAiToolId, type TSubagentModelOption } from "@deveye/shared";

export function effortsFor(
  tool: TAiToolId,
  models: TSubagentModelOption[] | undefined,
  model: string | null,
): string[] {
  if (tool === "claude-code") return CLAUDE_EFFORTS;

  const chosen = models?.find((option) => option.value === model);
  if (chosen || tool === "opencode") return chosen?.efforts ?? [];

  const [first, ...others] = models?.map((option) => option.efforts ?? []) ?? [];
  return first?.filter((effort) => others.every((efforts) => efforts.includes(effort))) ?? [];
}
