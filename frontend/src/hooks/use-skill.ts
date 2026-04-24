'use client';

import { useQuery } from '@tanstack/react-query';
import type { SkillManifest } from '@/types/skill';

export interface SkillResponse {
  skill: SkillManifest;
  related: SkillManifest[];
}

async function fetchSkill(slug: string): Promise<SkillResponse> {
  const res = await fetch(`/api/registry/skill/${encodeURIComponent(slug)}`);
  if (!res.ok) {
    if (res.status === 404) throw new Error('Skill not found');
    throw new Error('Failed to fetch skill');
  }
  return res.json();
}

export function useSkill(slug: string) {
  return useQuery({
    queryKey: ['skill', slug],
    queryFn: () => fetchSkill(slug),
    enabled: !!slug,
  });
}
