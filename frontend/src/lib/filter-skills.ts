import type { SkillManifest } from '@/types/skill';

const CATEGORY_KEYWORDS: Record<string, string[]> = {
  ai: ['ai', 'llm', 'machine learning', 'ml', 'neural', 'model', 'agent', 'claude', 'gpt', 'openai', 'anthropic', 'coding', 'dev', 'development', 'react', 'next', 'typescript', 'javascript'],
  testing: ['test', 'testing', 'qa', 'unit', 'e2e', 'jest', 'vitest', 'cypress', 'playwright', 'coverage'],
  docs: ['docs', 'documentation', 'readme', 'guide', 'tutorial', 'api reference'],
  utils: ['util', 'utility', 'helper', 'tool', 'cli', 'script', 'automation'],
  devops: ['devops', 'deploy', 'ci', 'cd', 'docker', 'kubernetes', 'github actions', 'vercel', 'aws'],
};

function skillMatchesCategory(skill: SkillManifest, category: string): boolean {
  const keywords = CATEGORY_KEYWORDS[category];
  if (!keywords) return true;

  const tagsMatch = skill.tags?.length
    ? skill.tags.some((t) => keywords.some((k) => t.toLowerCase().includes(k)))
    : false;

  if (tagsMatch) return true;

  const text = `${skill.name} ${skill.description}`.toLowerCase();
  return keywords.some((k) => text.includes(k));
}

export function filterSkills(
  skills: SkillManifest[],
  query: string,
  category: string
): SkillManifest[] {
  let filtered = skills;

  if (query.trim()) {
    const q = query.toLowerCase().trim();
    filtered = filtered.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        (s.tags ?? []).some((t) => t.toLowerCase().includes(q)) ||
        (s.author ?? '').toLowerCase().includes(q)
    );
  }

  if (category !== 'all') {
    filtered = filtered.filter((s) => skillMatchesCategory(s, category));
  }

  return filtered;
}

export function sortSkills(
  skills: SkillManifest[],
  sort: 'name' | 'stars'
): SkillManifest[] {
  const copy = [...skills];
  if (sort === 'name') {
    copy.sort((a, b) => a.name.localeCompare(b.name));
  }
  return copy;
}
