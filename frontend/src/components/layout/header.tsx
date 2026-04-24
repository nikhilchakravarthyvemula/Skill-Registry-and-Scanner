import Link from 'next/link';
import { MdExtension } from 'react-icons/md';

export function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/80 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="flex min-h-[44px] min-w-[44px] items-center gap-2 text-foreground transition-colors hover:text-foreground/90"
        >
          <MdExtension className="h-6 w-6 shrink-0 text-primary" />
          <span className="hidden text-lg font-semibold tracking-tight sm:inline">
            Agent Skills
          </span>
        </Link>
        <nav className="flex items-center gap-2 sm:gap-6">
          <Link
            href="/market"
            className="min-h-[44px] min-w-[44px] rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground sm:min-h-0 sm:min-w-0 sm:px-0 sm:py-0"
          >
            Marketplace
          </Link>
          <a
            href="https://github.com/Avik-creator/skills-registry"
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] min-w-[44px] rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground sm:min-h-0 sm:min-w-0 sm:px-0 sm:py-0"
          >
            GitHub
          </a>
        </nav>
      </div>
    </header>
  );
}
