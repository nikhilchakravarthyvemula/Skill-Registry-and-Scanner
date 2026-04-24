import { SkillCard } from './skill-card';
import type { SkillManifest } from '@/types/skill';

interface SkillGridProps {
  skills: SkillManifest[];
}

export function SkillGrid({ skills }: SkillGridProps) {
  if (skills.length === 0) {
    return (
      <div className="rounded-xl border border-border bg-card px-4 py-12 text-center text-sm text-muted-foreground sm:py-16 sm:text-base">
        No skills found. Try adjusting your search or filters.
      </div>
    );
  }

  return (
    <div className="grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {skills.map((skill) => (
        <SkillCard key={`${skill.name}-${skill.repository}`} skill={skill} />
      ))}
    </div>
  );
}
