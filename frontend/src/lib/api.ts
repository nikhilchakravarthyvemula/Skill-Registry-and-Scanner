import type { RegistryIndex, SkillManifest } from '@/types/skill';

export function getSkillBySlug(
  slug: string,
  index: RegistryIndex | null
): SkillManifest | null {
  if (!index) return null;
  const slugLower = slug.toLowerCase();
  return (
    index.skills.find(
      (s) => s.name.toLowerCase().replace(/\s+/g, '-') === slugLower
    ) ??
    index.skills.find(
      (s) => s.name.toLowerCase().replace(/\s+/g, '-').includes(slugLower)
    ) ??
    null
  );
}

export function getRelatedSkills(
  skill: SkillManifest,
  index: RegistryIndex | null,
  limit = 4
): SkillManifest[] {
  if (!index) return [];
  const author = skill.author || getScopedName(skill).split('/')[0];
  return index.skills
    .filter((s) => s.name !== skill.name && s.author === author)
    .slice(0, limit);
}

export function getScopedName(skill: SkillManifest): string {
  const repo = skill.repository;
  const match = repo.match(/github\.com\/([^/]+\/[^/]+)/i);
  if (match) return match[1].replace(/\/tree\/[^/]+.*$/, '');
  return skill.author ? `${skill.author}/${skill.name}` : skill.name;
}
