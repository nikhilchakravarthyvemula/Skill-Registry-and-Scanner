'use client';

import { useState } from 'react';
import { MdContentCopy, MdCheck } from 'react-icons/md';
import type { SkillManifest } from '@/types/skill';

interface InstallBlockProps {
  skill: SkillManifest;
}

export function InstallBlock({ skill }: InstallBlockProps) {
  const [copied, setCopied] = useState(false);
  // Use skill name for registry lookup so the correct skill is installed (not first from repo)
  const cmd = `npx ai-skills-registry-cli install ${skill.name}`;

  async function copy() {
    await navigator.clipboard.writeText(cmd);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
        Installation
      </p>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <code className="min-w-0 overflow-x-auto rounded bg-muted px-3 py-2 text-xs text-foreground sm:text-sm">
          {cmd}
        </code>
        <button
          onClick={copy}
          className="flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-lg border border-border px-3 py-2 text-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground sm:min-h-0"
        >
          {copied ? (
            <>
              <MdCheck className="h-4 w-4 text-primary" />
              Copied
            </>
          ) : (
            <>
              <MdContentCopy className="h-4 w-4" />
              Copy
            </>
          )}
        </button>
      </div>
    </div>
  );
}
