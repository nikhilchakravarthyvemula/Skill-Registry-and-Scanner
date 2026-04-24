'use client';

import { useQuery } from '@tanstack/react-query';
import { MarkdownContent } from './markdown-content';
import type { SkillManifest } from '@/types/skill';
import { getSkillContentUrl, parseRepoUrl } from '@/lib/skill-content';

interface SkillInstructionsProps {
  skill: SkillManifest;
}

async function fetchSkillContent(repo: string, path = 'SKILL.md'): Promise<string> {
  const params = new URLSearchParams({ repo, path });
  const res = await fetch(`/api/skill-content?${params}`);
  if (!res.ok) throw new Error('Failed to fetch');
  return res.text();
}

export function SkillInstructions({ skill }: SkillInstructionsProps) {
  const contentUrl = getSkillContentUrl(skill);
  const skillPath = (() => {
    const info = parseRepoUrl(skill.repository);
    return info?.path ? `${info.path}/SKILL.md` : 'SKILL.md';
  })();

  const { data, isLoading, error } = useQuery({
    queryKey: ['skill-content', skill.repository, 'SKILL.md'],
    queryFn: () => fetchSkillContent(skill.repository, skillPath),
    enabled: !!skill.repository && !!contentUrl,
  });

  if (!skill.repository?.trim()) {
    return null;
  }

  if (!contentUrl) {
    return null;
  }

  if (isLoading) {
    return (
      <div className="rounded-lg border border-border bg-card p-6">
        <h2 className="text-sm font-medium uppercase tracking-wider text-muted-foreground mb-4">
          Skill Instructions
        </h2>
        <div className="h-32 animate-pulse rounded bg-muted" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-border bg-card p-6">
        <h2 className="text-sm font-medium uppercase tracking-wider text-muted-foreground mb-4">
          Skill Instructions
        </h2>
        <p className="text-sm text-muted-foreground">
          SKILL.md not available for this repository.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-border bg-card p-4 sm:p-6">
      <h2 className="text-sm font-medium uppercase tracking-wider text-muted-foreground mb-4">
        Skill Instructions
      </h2>
      <MarkdownContent content={data ?? ''} />
    </div>
  );
}
