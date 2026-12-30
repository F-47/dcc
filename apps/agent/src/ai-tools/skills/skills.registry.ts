import type { TRegistryRepo, TRegistrySkill } from '@deveye/shared';
import { BadGatewayException } from '@nestjs/common';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { runTool } from '../../common/run-tool.js';

const REGISTRY_URL = 'https://skills.sh';
const SEARCH_LIMIT = 50;
const SEARCH_TIMEOUT_MS = 10_000;
const REPO_LIST_TIMEOUT_MS = 15_000;
const REPO_CACHE_MS = 10 * 60_000;
const GITHUB_REPO = /^[\w.-]+\/[\w.-]+$/;
const SKILL_FILE = 'SKILL.md';

type TSearchHit = {
  id: string;
  name: string;
  source: string;
  skillId: string;
  installs: number;
};

const repoCache = new Map<string, Promise<Set<string> | null>>();

export async function searchSkillRegistry(
  query: string,
): Promise<TRegistrySkill[]> {
  return groupByName(await fetchHits(query)).map((group) => ({
    name: group[0].name,
    sources: group.map((hit) => ({
      id: hit.id,
      source: hit.source,
      skillId: hit.skillId,
      installs: hit.installs,
      url: `${REGISTRY_URL}/${hit.source}/${hit.skillId}`,
    })),
  }));
}

// skills.sh keeps listing skills after their repo renames or removes them, so the web checks each repo here.
export async function checkRegistryRepo(repo: string): Promise<TRegistryRepo> {
  const skills = await listRepoSkills(repo);
  return { repo, skills: skills && [...skills] };
}

async function fetchHits(query: string): Promise<TSearchHit[]> {
  const url = new URL('/api/search', REGISTRY_URL);
  url.searchParams.set('q', query);
  url.searchParams.set('limit', String(SEARCH_LIMIT));

  const response = await fetch(url, {
    signal: AbortSignal.timeout(SEARCH_TIMEOUT_MS),
  }).catch(() => null);

  if (!response?.ok) {
    throw new BadGatewayException("Couldn't reach skills.sh");
  }

  const { skills = [] } = (await response.json()) as { skills?: TSearchHit[] };
  return skills;
}

function listRepoSkills(source: string): Promise<Set<string> | null> {
  if (!GITHUB_REPO.test(source)) return Promise.resolve(null);

  const cached = repoCache.get(source);
  if (cached) return cached;

  const listing = readRepoSkills(source);

  repoCache.set(source, listing);
  setTimeout(() => repoCache.delete(source), REPO_CACHE_MS).unref();

  return listing;
}

async function readRepoSkills(source: string): Promise<Set<string> | null> {
  const folder = await mkdtemp(join(tmpdir(), 'deveye-skills-'));

  try {
    await runTool(
      'git',
      [
        'clone',
        '--depth=1',
        '--filter=blob:none',
        '--no-checkout',
        '--quiet',
        `https://github.com/${source}.git`,
        folder,
      ],
      { timeout: REPO_LIST_TIMEOUT_MS },
    );
    const files = await runTool(
      'git',
      ['ls-tree', '-r', '--name-only', 'HEAD'],
      {
        cwd: folder,
        timeout: REPO_LIST_TIMEOUT_MS,
      },
    );

    return skillFolderNames(files, source);
  } catch (error) {
    const stderr = (error as { stderr?: string }).stderr ?? '';
    return /not found/i.test(stderr) ? new Set() : null;
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

function skillFolderNames(files: string, source: string): Set<string> {
  const names = files
    .split('\n')
    .filter((file) => basename(file) === SKILL_FILE)
    .map((file) => dirname(file))
    .map((folder) => (folder === '.' ? basename(source) : basename(folder)));

  return new Set(names.map((name) => name.toLowerCase()));
}

function groupByName(hits: TSearchHit[]): TSearchHit[][] {
  const groups = new Map<string, TSearchHit[]>();

  for (const hit of hits) {
    const key = hit.name.toLowerCase();
    groups.set(key, [...(groups.get(key) ?? []), hit]);
  }

  return [...groups.values()].map((group) =>
    group.toSorted((a, b) => b.installs - a.installs),
  );
}
