import { z } from "zod";

// Words that at least one shell reads as its own syntax, so an alias with that name breaks it.
const RESERVED_WORDS = new Set(
  (
    "and aux begin break builtin case catch class command con continue coproc data do done elif else elseif end enum esac exec " +
    "exit fi filter finally for foreach from function if in not nul or param prn process read return select set status " +
    "string switch test then throw time trap try until using while"
  ).split(" "),
);

export const aliasSchema = z
  .strictObject({
    name: z
      .string()
      .trim()
      .min(1, "Name is required")
      .max(40, "Name cannot exceed 40 characters")
      .regex(/^[A-Za-z_][A-Za-z0-9_-]*$/, "Start with a letter, then use letters, numbers, - and _")
      .refine((name) => !RESERVED_WORDS.has(name.toLowerCase()), "Shells use this word themselves. Pick another name"),
    command: z
      .string()
      .trim()
      .min(1, "Command is required")
      .max(1000, "Command cannot exceed 1000 characters")
      .regex(/^\P{Cc}*$/u, "Use one line, without tabs"),
    isScript: z.literal(true).optional(),
  })
  .refine(({ command, isScript }) => !isScript || /^(?:[A-Za-z]:[\\/]|\/)[^"]+$/.test(command), {
    path: ["command"],
    message: "Enter the full path of the script, without quotes",
  });

export const aliasesSchema = z.array(aliasSchema);

export type TAlias = z.infer<typeof aliasSchema>;

export type TAliasShellId = "pwsh" | "powershell" | "cmd" | "bash" | "zsh" | "fish";

export type TAliasShell = {
  id: TAliasShellId;
  name: string;
  profile: string | null;
  script: string;
  isOn: boolean;
  isCurrent: boolean;
  isBlocked: boolean;
};

export type TFoundAlias = Omit<TAlias, "command"> & { command: string | null; source: string };

export type TAliasOriginal = { path: string; line: string | null };

export type TAliases = { aliases: TAlias[]; migrated: string[]; shells: TAliasShell[] };

export const aliasShellPayloadSchema = z.strictObject({ isOn: z.boolean() });

export type TAliasShellPayload = z.infer<typeof aliasShellPayloadSchema>;
