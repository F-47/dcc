import { describe, expect, it } from 'vitest';
import type { TNamedRemote } from '../project-git-account/git-remotes.service.js';
import { buildWebLinks } from './web-links.js';

function remote(
  url: string,
  host: string,
  protocol: TNamedRemote['protocol'] = 'ssh',
): TNamedRemote {
  return {
    name: 'origin',
    url,
    host,
    urlHost: host,
    protocol,
    username: null,
    hasPassword: false,
  };
}

const feature = { name: 'feat/open', isPushed: true, isDefault: false };

describe('buildWebLinks', () => {
  it('links a GitHub repository, branch and pull request', () => {
    expect(
      buildWebLinks(remote('git@github.com:me/app.git', 'github.com'), feature),
    ).toEqual({
      siteName: 'GitHub',
      repository: 'https://github.com/me/app',
      branch: 'https://github.com/me/app/tree/feat/open',
      mergeRequest: {
        label: 'Create pull request',
        url: 'https://github.com/me/app/compare/feat/open?expand=1',
      },
    });
  });

  it('links a self-hosted GitLab merge request, without the login in the URL', () => {
    const links = buildWebLinks(
      remote(
        'https://me:token@gitlab.example.com/group/sub/app.git',
        'gitlab.example.com',
        'https',
      ),
      feature,
    );

    expect(links?.repository).toBe('https://gitlab.example.com/group/sub/app');
    expect(links?.mergeRequest?.url).toBe(
      'https://gitlab.example.com/group/sub/app/-/merge_requests/new?merge_request%5Bsource_branch%5D=feat%2Fopen',
    );
  });

  it('uses the real host of an SSH alias', () => {
    expect(
      buildWebLinks(remote('git@github-work:me/app.git', 'github.com'), feature)
        ?.repository,
    ).toBe('https://github.com/me/app');
  });

  it('offers no merge request for the default branch', () => {
    const links = buildWebLinks(
      remote('git@github.com:me/app.git', 'github.com'),
      {
        name: 'main',
        isPushed: true,
        isDefault: true,
      },
    );

    expect(links?.branch).toBe('https://github.com/me/app/tree/main');
    expect(links?.mergeRequest).toBeNull();
  });

  it('links neither branch nor merge request before the branch is pushed', () => {
    const links = buildWebLinks(
      remote('git@github.com:me/app.git', 'github.com'),
      {
        ...feature,
        isPushed: false,
      },
    );

    expect(links).toMatchObject({ branch: null, mergeRequest: null });
  });

  it('links only the repository of an unknown site', () => {
    expect(
      buildWebLinks(
        remote('git@git.example.com:me/app.git', 'git.example.com'),
        feature,
      ),
    ).toEqual({
      siteName: 'git.example.com',
      repository: 'https://git.example.com/me/app',
      branch: null,
      mergeRequest: null,
    });
  });

  it('gives nothing for a path that is not a plain repository', () => {
    expect(
      buildWebLinks(remote('git@github.com:me/a"b', 'github.com'), feature),
    ).toBeNull();
  });
});
