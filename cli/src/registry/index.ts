import axios from 'axios';
import type { RegistryIndex, SkillManifest, SkillSource } from '../types';
import { readJson, writeJson, ensureDir, CACHE_DIR } from '../utils/file';
import * as path from 'path';
import { info, success, error } from '../utils/output';

const DEFAULT_REGISTRY_URL = 'https://skills-registry-frontend.vercel.app/api/registry';
/** Same base as config/skills (`CACHE_DIR`) so tests with `AI_SKILLS_TEST` stay isolated. */
const REGISTRY_CACHE_FILE = path.join(CACHE_DIR, 'registry-cache.json');

export interface RegistrySource {
  name: string;
  url: string;
  type: 'github' | 'npm' | 'local';
}

export async function fetchRegistryIndex(registryUrl: string = DEFAULT_REGISTRY_URL): Promise<RegistryIndex | null> {
  try {
    const url = registryUrl.includes('?') ? `${registryUrl}&full=1` : `${registryUrl}?full=1`;
    const response = await axios.get(url, { timeout: 60000 });
    return response.data as RegistryIndex;
  } catch (err) {
    return null;
  }
}

export async function getRegistryCache(): Promise<RegistryIndex | null> {
  return readJson<RegistryIndex>(REGISTRY_CACHE_FILE);
}

export async function saveRegistryCache(index: RegistryIndex): Promise<void> {
  await ensureDir(path.dirname(REGISTRY_CACHE_FILE));
  await writeJson(REGISTRY_CACHE_FILE, index);
}

export async function searchRegistry(
  query: string,
  sources: RegistrySource[] = []
): Promise<SkillManifest[]> {
  const results: SkillManifest[] = [];
  const normalizedQuery = query.toLowerCase();

  const defaultIndex = await getRegistryCache() || await fetchRegistryIndex();

  if (defaultIndex) {
    const matched = defaultIndex.skills.filter(skill =>
      skill.name.toLowerCase().includes(normalizedQuery) ||
      skill.description.toLowerCase().includes(normalizedQuery) ||
      skill.tags.some(tag => tag.toLowerCase().includes(normalizedQuery))
    );
    results.push(...matched);
  }

  for (const source of sources) {
    if (source.type === 'github') {
      const sourceResults = await searchGitHubSource(source.url, normalizedQuery);
      results.push(...sourceResults);
    }
  }

  return deduplicateSkills(results);
}

async function searchGitHubSource(repoUrl: string, query: string): Promise<SkillManifest[]> {
  try {
    const apiUrl = repoUrl.replace('github.com', 'api.github.com/repos');
    const response = await axios.get(`${apiUrl}/contents`, { timeout: 5000 });

    const results: SkillManifest[] = [];
    const contents = Array.isArray(response.data) ? response.data : [response.data];

    for (const item of contents) {
      if (item.type === 'dir' && item.name.includes(query)) {
        results.push({
          name: item.name,
          description: `Skill from ${repoUrl}`,
          version: '1.0.0',
          author: 'unknown',
          agents: [],
          tags: [],
          repository: `${repoUrl}/tree/main/${item.name}`,
        });
      }
    }

    return results;
  } catch {
    return [];
  }
}

function deduplicateSkills(skills: SkillManifest[]): SkillManifest[] {
  const seen = new Set<string>();
  return skills.filter(skill => {
    const key = skill.name.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export async function getSkillFromRegistry(name: string): Promise<SkillManifest | null> {
  const index = await getRegistryCache() || await fetchRegistryIndex();

  if (!index) return null;

  // Exact match by skill name
  const byName = index.skills.find(s => s.name.toLowerCase() === name.toLowerCase());
  if (byName) return byName;

  // Lookup by owner/repo (e.g. "coreyhaines31/marketingskills") - registry skills use GitHub URLs
  if (name.includes('/')) {
    const repoSlug = name.toLowerCase().replace(/\s+/g, '');
    return index.skills.find(s =>
      s.repository?.toLowerCase().includes(`github.com/${repoSlug}`)
    ) ?? null;
  }

  return null;
}
