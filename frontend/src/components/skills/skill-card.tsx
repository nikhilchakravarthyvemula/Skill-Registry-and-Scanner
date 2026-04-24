import Link from 'next/link';
import { MdChevronRight } from 'react-icons/md';
import type { SkillManifest } from '@/types/skill';
import { getScopedName } from '@/lib/api';

interface SkillCardProps {
  skill: SkillManifest;
}

export function SkillCard({ skill }: SkillCardProps) {
  const slug = skill.name.toLowerCase().replace(/\s+/g, '-');
  const scoped = getScopedName(skill);

  return (
    <Link
      href={`/skill/${slug}`}
      className="group block min-h-[120px] rounded-xl border border-border bg-card p-4 transition-all hover:border-primary/50 hover:bg-card/80 sm:p-5"
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-medium text-foreground transition-colors group-hover:text-foreground/90">
          {skill.name}
        </h3>
      </div>
      <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">
        {skill.description}
      </p>
      <div className="mt-4 flex items-center justify-between">
        <span className="text-xs text-muted-foreground">{scoped}</span>
        <span className="flex items-center text-xs text-muted-foreground transition-colors group-hover:text-foreground">
          View <MdChevronRight className="ml-0.5 h-4 w-4" />
        </span>
      </div>
    </Link>
  );
}
