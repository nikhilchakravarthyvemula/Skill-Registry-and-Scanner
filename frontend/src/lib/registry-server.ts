/**
 * Server-only: fetches registry from R2. Never import this from client components.
 * REGISTRY_URL is only used here and never bundled for the client.
 */
import type { RegistryIndex, SkillManifest } from '@/types/skill';

export async function fetchRegistry(): Promise<RegistryIndex | null> {
  const url = process.env.REGISTRY_URL;
  if (!url) return null;
  try {
    const res = await fetch(url, {
      next: { revalidate: 600 },
    });
    if (!res.ok) return null;
    return res.json() as Promise<RegistryIndex>;
  } catch {
    return null;
  }
}

function toSlug(name: string): string {
  return name.toLowerCase().replace(/\s+/g, '-');
}

export function getSkillBySlug(
  skills: SkillManifest[],
  slug: string
): SkillManifest | null {
  const slugLower = slug.toLowerCase();
  return (
    skills.find((s) => toSlug(s.name) === slugLower) ??
    skills.find((s) => toSlug(s.name).includes(slugLower)) ??
    null
  );
}

export function getRelatedSkills(
  skill: SkillManifest,
  skills: SkillManifest[],
  limit = 4
): SkillManifest[] {
  const author = skill.author;
  return skills
    .filter((s) => s.name !== skill.name && s.author === author)
    .slice(0, limit);
}
