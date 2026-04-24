'use client';

import { Suspense, use } from 'react';
import { useSkill } from '@/hooks/use-skill';
import { SkillDetailContent } from '@/components/skills/skill-detail-content';
import Link from 'next/link';

function SkillPageContent({ params }: { params: Promise<{ slug: string }> }) {
  const resolved = use(params);
  const slug = resolved.slug;
  const { data, isLoading, error } = useSkill(slug);

  if (isLoading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-primary" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="rounded-xl border border-border bg-card py-12 text-center text-sm text-muted-foreground sm:py-16 sm:text-base">
          {(error as Error)?.message === 'Skill not found' ? (
            <>Skill not found. <Link href="/market" className="text-foreground hover:underline">Back to marketplace</Link></>
          ) : (
            <>Failed to load skill. <Link href="/market" className="text-foreground hover:underline">Back to marketplace</Link></>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
      <SkillDetailContent skill={data.skill} related={data.related} />
    </div>
  );
}

export default function SkillPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[40vh] items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-primary" />
        </div>
      }
    >
      <SkillPageContent params={params} />
    </Suspense>
  );
}
