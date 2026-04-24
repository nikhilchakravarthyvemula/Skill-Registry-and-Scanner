import Link from 'next/link';
import { getScopedName } from '@/lib/api';
import { parseRepoUrl } from '@/lib/skill-content';
import { InstallBlock } from './install-block';
import { SkillCard } from './skill-card';
import { SkillFileViewer } from './skill-file-viewer';
import { SkillInstructions } from './skill-instructions';
import type { SkillManifest } from '@/types/skill';

interface SkillDetailContentProps {
  skill: SkillManifest;
  related: SkillManifest[];
}

export function SkillDetailContent({ skill, related }: SkillDetailContentProps) {
  const scoped = getScopedName(skill);
  const repoUrl = skill.repository.startsWith('http')
    ? skill.repository
    : `https://github.com/${scoped}`;

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h1 className="text-xl font-semibold text-foreground sm:text-2xl">
              {skill.name}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground sm:text-base">{scoped}</p>
          </div>
          <a
            href={repoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg border border-border px-4 py-2 text-sm text-foreground hover:bg-accent"
          >
            View on GitHub
          </a>
        </div>
        <p className="mt-4 text-sm text-card-foreground sm:text-base">{skill.description}</p>
      </div>

      <InstallBlock skill={skill} />

      <SkillFileViewer skill={skill} />
      {/* Fallback when tree not available (non-GitHub or empty repo) */}
      {(!skill.repository?.trim() || parseRepoUrl(skill.repository)?.provider !== 'github') && (
        <SkillInstructions skill={skill} />
      )}

      <div className="grid gap-4 sm:gap-6 sm:grid-cols-2">
        <div className="rounded-lg border border-border bg-card p-4 sm:p-5">
          <h2 className="text-sm font-medium uppercase tracking-wider text-muted-foreground">
            Details
          </h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div>
              <dt className="text-muted-foreground">Repository</dt>
              <dd className="text-foreground">{scoped}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Version</dt>
              <dd className="text-foreground">{skill.version}</dd>
            </div>
            {skill.tags?.length ? (
              <div>
                <dt className="text-muted-foreground">Tags</dt>
                <dd className="flex flex-wrap gap-1.5 mt-1">
                  {skill.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded-md bg-primary/10 px-2 py-0.5 text-xs text-primary"
                    >
                      {tag}
                    </span>
                  ))}
                </dd>
              </div>
            ) : null}
          </dl>
        </div>
        <div className="rounded-lg border border-border bg-card p-4 sm:p-5">
          <h2 className="text-sm font-medium uppercase tracking-wider text-muted-foreground">
            Usage
          </h2>
          <p className="mt-3 text-sm text-muted-foreground">
            After installing, this skill will be available to your AI coding
            assistant. Use the CLI to verify: <code className="rounded bg-muted px-1">npx ai-skills-registry-cli check</code>
          </p>
        </div>
      </div>

      {related.length > 0 && (
        <div>
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="text-base font-medium text-foreground sm:text-lg">
              More by {skill.author || scoped.split('/')[0]}
            </h2>
            <Link
              href="/market"
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              View all
            </Link>
          </div>
          <div className="grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {related.slice(0, 4).map((s) => (
              <SkillCard key={`${s.name}-${s.repository}`} skill={s} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
