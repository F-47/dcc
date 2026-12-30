import type { TProjectWebLinks } from '@deveye/shared';
import { findRepositoryPath } from '../project-git-account/git-remote.parser.js';
import type { TNamedRemote } from '../project-git-account/git-remotes.service.js';

type TSite = {
  name: string;
  branchPath: (branch: string) => string;
  mergeRequest: { label: string; path: (branch: string) => string };
};

export type TBranchState = {
  name: string;
  isPushed: boolean;
  isDefault: boolean;
};

const GITHUB: TSite = {
  name: 'GitHub',
  branchPath: (branch) => `/tree/${encodeBranch(branch)}`,
  mergeRequest: {
    label: 'Create pull request',
    path: (branch) => `/compare/${encodeBranch(branch)}?expand=1`,
  },
};

const GITLAB: TSite = {
  name: 'GitLab',
  branchPath: (branch) => `/-/tree/${encodeBranch(branch)}`,
  mergeRequest: {
    label: 'Create merge request',
    path: (branch) =>
      `/-/merge_requests/new?merge_request%5Bsource_branch%5D=${encodeURIComponent(branch)}`,
  },
};

const BITBUCKET: TSite = {
  name: 'Bitbucket',
  branchPath: (branch) => `/src/${encodeBranch(branch)}`,
  mergeRequest: {
    label: 'Create pull request',
    path: (branch) => `/pull-requests/new?source=${encodeURIComponent(branch)}`,
  },
};

const WEB_HOST = /^[a-z0-9][a-z0-9.-]*(:\d+)?$/i;
const REPOSITORY_PATH = /^[\w.-]+(\/[\w.-]+)+$/;

// Only links built from a plain host and path are given out, so a remote can't point the browser elsewhere.
export function buildWebLinks(
  remote: TNamedRemote,
  branch: TBranchState | null,
): TProjectWebLinks | null {
  const path = findRepositoryPath(remote.url)
    ?.replace(/\/+$/, '')
    .replace(/\.git$/, '');

  if (!path || !REPOSITORY_PATH.test(path) || !WEB_HOST.test(remote.host)) {
    return null;
  }

  const repository = `${remote.protocol === 'http' ? 'http' : 'https'}://${remote.host}/${path}`;
  const site = findSite(remote.host);

  if (!site) {
    return {
      siteName: remote.host,
      repository,
      branch: null,
      mergeRequest: null,
    };
  }

  const pushed = branch?.isPushed ? branch : null;

  return {
    siteName: site.name,
    repository,
    branch: pushed && repository + site.branchPath(pushed.name),
    mergeRequest:
      pushed && !pushed.isDefault
        ? {
            label: site.mergeRequest.label,
            url: repository + site.mergeRequest.path(pushed.name),
          }
        : null,
  };
}

function findSite(host: string): TSite | null {
  const name = host.toLowerCase().replace(/:\d+$/, '');

  if (name === 'github.com') return GITHUB;
  if (name === 'bitbucket.org') return BITBUCKET;
  if (name.split('.').includes('gitlab')) return GITLAB;

  return null;
}

function encodeBranch(branch: string) {
  return branch.split('/').map(encodeURIComponent).join('/');
}
