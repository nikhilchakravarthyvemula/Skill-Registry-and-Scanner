'use client';

import { useState, useEffect } from 'react';
import { MdNavigateBefore, MdNavigateNext } from 'react-icons/md';
import { useRegistryPage } from '@/hooks/use-registry-page';
import { SearchBar } from '@/components/search/search-bar';
import { CategoryFilters } from '@/components/search/category-filters';
import { SkillGrid } from '@/components/skills/skill-grid';

const SKILLS_PER_PAGE = 18;

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

export function BrowseSkills() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [page, setPage] = useState(1);
  const debouncedSearch = useDebounce(query, 300);

  const { data, isLoading, error } = useRegistryPage(
    page,
    SKILLS_PER_PAGE,
    debouncedSearch,
    category
  );

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, category]);

  const totalPages = data?.totalPages ?? 0;

  if (isLoading && !data) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-primary" />
      </div>
    );
  }

  if (error || (!data && !isLoading)) {
    return (
      <div className="rounded-xl border border-border bg-card px-4 py-12 text-center text-sm text-muted-foreground sm:py-16 sm:text-base">
        Failed to load registry. Please try again later.
      </div>
    );
  }

  const skills = data?.skills ?? [];

  return (
    <div className="space-y-4 sm:space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-foreground sm:text-2xl">
          Browse Skills
        </h1>
        <p className="mt-1 text-sm text-muted-foreground sm:text-base">
          Discover and install skills for your AI coding assistant
        </p>
      </div>

      <SearchBar
        value={query}
        onChange={setQuery}
        placeholder="Search skills..."
        count={data?.total}
      />

      <CategoryFilters active={category} onSelect={setCategory} />

      <SkillGrid skills={skills} />

      {totalPages > 1 && data && (
        <div className="flex flex-wrap items-center justify-center gap-2 pt-4 sm:gap-3">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="flex min-h-[44px] items-center gap-1 rounded-lg border border-border px-4 py-2 text-sm text-foreground disabled:opacity-50 hover:bg-accent"
          >
            <MdNavigateBefore className="h-5 w-5 shrink-0" />
            <span className="hidden sm:inline">Previous</span>
          </button>
          <span className="flex min-h-[44px] items-center px-4 text-sm text-muted-foreground">
            {page} / {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="flex min-h-[44px] items-center gap-1 rounded-lg border border-border px-4 py-2 text-sm text-foreground disabled:opacity-50 hover:bg-accent"
          >
            <span className="hidden sm:inline">Next</span>
            <MdNavigateNext className="h-5 w-5 shrink-0" />
          </button>
        </div>
      )}
    </div>
  );
}
