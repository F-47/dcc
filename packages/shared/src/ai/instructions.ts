import { z } from "zod";
import { aiToolIdSchema, type TAiToolId } from "./tools.js";

export type TInstructionsStatus = "own" | "copy" | "outdated-copy" | "claude-fallback" | "missing" | "source";

export type TToolInstructions = {
  tool: TAiToolId;
  path: string;
  status: TInstructionsStatus;
};

export type TGlobalInstructions = {
  claudePath: string;
  hasClaudeRules: boolean;
  tools: TToolInstructions[];
};

export const instructionsCopySchema = z.object({ tool: aiToolIdSchema });

export type TInstructionsCopy = z.infer<typeof instructionsCopySchema>;
