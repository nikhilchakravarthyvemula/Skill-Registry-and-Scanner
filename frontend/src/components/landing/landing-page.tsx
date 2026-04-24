'use client';

import Link from 'next/link';
import { LandingHero } from './landing-hero';
import { LandingFeatures } from './landing-features';

export function LandingPage() {
  return (
    <div>
      <LandingHero />
      <LandingFeatures />
      <section className="px-4 pb-16 sm:pb-20 sm:px-6">
        <div className="mx-auto max-w-4xl text-center">
          <Link
            href="/market"
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-primary px-8 py-4 text-base font-medium text-primary-foreground transition-colors hover:bg-primary/90 sm:w-auto sm:text-lg"
          >
            Browse Marketplace
          </Link>
        </div>
      </section>
    </div>
  );
}
