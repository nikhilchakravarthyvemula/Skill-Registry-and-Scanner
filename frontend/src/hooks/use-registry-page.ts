'use client';

import { useQuery } from '@tanstack/react-query';
import type { SkillManifest } from '@/types/skill';

export interface RegistryPageResponse {
  skills: SkillManifest[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  version: string;
  updatedAt: string;
}

async function fetchRegistryPage(
  page: number,
  limit: number,
  search: string,
  category: string
): Promise<RegistryPageResponse> {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
    search,
    category,
  });
  const res = await fetch(`/api/registry?${params}`);
  if (!res.ok) throw new Error('Failed to fetch registry');
  return res.json();
}

export function useRegistryPage(
  page: number,
  limit: number,
  search: string,
  category: string
) {
  return useQuery({
    queryKey: ['registry', 'page', page, limit, search, category],
    queryFn: () => fetchRegistryPage(page, limit, search, category),
  });
}
