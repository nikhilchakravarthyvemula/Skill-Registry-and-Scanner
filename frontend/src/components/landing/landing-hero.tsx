'use client';

import Link from 'next/link';
import { MdExtension, MdRocketLaunch } from 'react-icons/md';

export function LandingHero() {
  return (
    <section className="relative overflow-hidden py-16 sm:py-20 md:py-28">
      <div className="absolute inset-0 -z-10 hero-gradient" />
      <div className="mx-auto max-w-4xl px-4 sm:px-6 text-center">
        <div className="mb-4 sm:mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs sm:text-sm text-muted-foreground">
          <MdExtension className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 text-primary" />
          <span>45+ AI coding agents supported</span>
        </div>
        <h1 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl md:text-5xl lg:text-6xl">
          Supercharge your AI assistant
        </h1>
        <p className="mt-4 text-base text-muted-foreground sm:mt-6 sm:text-lg md:text-xl">
          Discover, install, and sync skills across Cursor, Claude Code, Windsurf,
          and 40+ other AI coding agents. One registry, every platform.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:mt-10 sm:flex-row sm:flex-wrap sm:justify-center sm:gap-4">
          <Link
            href="/market"
            className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            <MdRocketLaunch className="h-5 w-5 shrink-0" />
            Browse Skills
          </Link>
          <Link
            href="https://github.com/Avik-creator/skills-registry"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[48px] items-center justify-center rounded-lg border border-border px-6 py-3 font-medium text-foreground transition-colors hover:bg-accent"
          >
            View on GitHub
          </Link>
        </div>
      </div>
    </section>
  );
}
