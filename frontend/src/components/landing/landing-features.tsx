'use client';

import {
  MdDashboard,
  MdInstallDesktop,
  MdSync,
  MdCategory,
} from 'react-icons/md';

const FEATURES = [
  {
    icon: MdDashboard,
    title: 'Browse & discover',
    description:
      'Search through curated skills from the community. Filter by category, author, and tags.',
  },
  {
    icon: MdInstallDesktop,
    title: 'One-command install',
    description:
      'Install any skill with a single CLI command. Works across 45+ AI coding agents.',
  },
  {
    icon: MdSync,
    title: 'Sync across agents',
    description:
      'Keep your skills in sync across Cursor, Claude, Windsurf, and more.',
  },
  {
    icon: MdCategory,
    title: 'Multi-source',
    description:
      'Install from registry, GitHub, npm, or local directories. Flexible and powerful.',
  },
];

export function LandingFeatures() {
  return (
    <section className="py-12 sm:py-16 md:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <h2 className="text-center text-xl font-semibold text-foreground sm:text-2xl">
          Why Agent Skills?
        </h2>
        <p className="mx-auto mt-2 max-w-2xl text-center text-sm text-muted-foreground sm:text-base">
          The open registry for AI agent skills. Install once, use everywhere.
        </p>
        <div className="mt-8 grid gap-4 sm:mt-12 sm:gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map(({ icon: Icon, title, description }) => (
            <div
              key={title}
              className="rounded-xl border border-border bg-card p-4 transition-colors hover:border-primary/50 sm:p-6"
            >
              <div className="mb-4 inline-flex rounded-lg bg-primary/10 p-2.5">
                <Icon className="h-6 w-6 text-primary" />
              </div>
              <h3 className="font-medium text-foreground">{title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
