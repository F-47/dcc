import type { TGitFile } from "@deveye/shared";

export type TChangeGroup = "conflicts" | "staged" | "unstaged" | "untracked";

export const CHANGE_GROUPS: Array<{ key: TChangeGroup; label: string; description: string }> = [
  { key: "conflicts", label: "Merge conflicts", description: "Resolve these before you can commit." },
  { key: "staged", label: "Staged", description: "Included in the next commit." },
  { key: "unstaged", label: "Not staged", description: "Changed in the working tree but not added yet." },
  { key: "untracked", label: "Untracked", description: "New files Git isn't tracking yet." },
];

const CODE_LABELS: Record<string, string> = {
  M: "Modified",
  A: "Added",
  D: "Deleted",
  R: "Renamed",
  C: "Copied",
  T: "Type changed",
  "!": "Conflict",
  "?": "Untracked",
};

const CONFLICT_CODES = new Set(["DD", "AU", "UD", "UA", "DU", "AA", "UU"]);

export function changeLabel(code: string): string {
  return CODE_LABELS[code] ?? code;
}

export function primaryChangeCode(file: TGitFile): string {
  if (file.status === "??") return "?";
  if (CONFLICT_CODES.has(file.status)) return "!";

  const [index, worktree] = file.status;

  return index !== " " ? index : worktree;
}

export function groupGitFiles(files: TGitFile[]): Record<TChangeGroup, Array<{ file: TGitFile; code: string }>> {
  const groups: Record<TChangeGroup, Array<{ file: TGitFile; code: string }>> = {
    conflicts: [],
    staged: [],
    unstaged: [],
    untracked: [],
  };

  for (const file of files) {
    const [index, worktree] = file.status;

    if (file.status === "??") {
      groups.untracked.push({ file, code: "?" });
    } else if (CONFLICT_CODES.has(file.status)) {
      groups.conflicts.push({ file, code: "!" });
    } else {
      if (index !== " ") groups.staged.push({ file, code: index });
      if (worktree !== " ") groups.unstaged.push({ file, code: worktree });
    }
  }

  return groups;
}
