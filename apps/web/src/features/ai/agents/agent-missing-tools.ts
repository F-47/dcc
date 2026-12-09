import { AI_TOOL_IDS, type TSubagent } from "@dcc/shared";

export function missingToolsOf(agent: TSubagent) {
  return AI_TOOL_IDS.filter((tool) => !agent.tools.includes(tool));
}
