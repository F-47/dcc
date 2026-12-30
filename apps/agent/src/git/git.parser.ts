import type { TGitBranch, TGitCommit, TGitFile } from '@deveye/shared';

// Looking inside a submodule would run the programs its own config names.
export const STATUS_ARGS = [
  'status',
  '--porcelain=v1',
  '-z',
  '--branch',
  '--ignore-submodules=dirty',
];

export function parseGitStatus(output: string) {
  const records = output.split('\0').filter(Boolean);

  const branchInfo = records.shift() ?? '';
  const branchDetails = branchInfo.replace(/^## /, '');

  const isDetached =
    branchDetails.startsWith('HEAD') ||
    branchDetails.includes('(no branch)') ||
    branchDetails.includes('(detached');

  const branch = isDetached
    ? null
    : branchDetails
        .replace(/^No commits yet on /, '')
        .split('...')[0]
        .split(' ')[0];

  const ahead = Number(branchDetails.match(/\bahead (\d+)\b/i)?.[1] ?? 0);
  const behind = Number(branchDetails.match(/\bbehind (\d+)\b/i)?.[1] ?? 0);

  const files: TGitFile[] = [];

  for (let i = 0; i < records.length; i++) {
    const record = records[i];
    const status = record.slice(0, 2);
    const path = record.slice(3);

    const isRenameOrCopy = status.includes('R') || status.includes('C');

    if (isRenameOrCopy) {
      const originalPath = records[++i];

      files.push({
        status,
        path,
        originalPath,
      });

      continue;
    }

    files.push({ status, path });
  }

  return {
    isGitRepository: true,
    branch,
    isDetached,
    isClean: files.length === 0,
    ahead,
    behind,
    files,
  };
}

export function parseGitBranches(
  localOutput: string,
  remoteOutput: string,
  currentBranch: string,
): TGitBranch[] {
  const currentBranchName = currentBranch.trim();

  const localBranches: TGitBranch[] = localOutput
    .split('\n')
    .filter(Boolean)
    .map((name) => ({
      name: name.trim(),
      type: 'LOCAL',
      isCurrent: name.trim() === currentBranchName,
    }));

  const remoteBranches: TGitBranch[] = remoteOutput
    .split('\n')
    .filter(Boolean)
    .map((name) => ({
      name: name.trim(),
      type: 'REMOTE',
      isCurrent: false,
    }));

  return [...localBranches, ...remoteBranches];
}

export function parseGitCommits(output: string): TGitCommit[] {
  return output
    .split('\x1e')
    .filter(Boolean)
    .map((record) => {
      const [hash, shortHash, message, author, authorEmail, date] =
        record.split('\0');

      if (
        !hash ||
        !shortHash ||
        message === undefined ||
        author === undefined ||
        authorEmail === undefined ||
        !date
      ) {
        throw new Error('Invalid Git commit output.');
      }

      return {
        hash,
        shortHash,
        message,
        author,
        authorEmail,
        date: date.trim(),
      };
    });
}
