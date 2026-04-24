'use client';

import { MdSearch } from 'react-icons/md';

interface SearchBarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  count?: number;
}

export function SearchBar({
  value,
  onChange,
  placeholder = 'Search skills...',
  count,
}: SearchBarProps) {
  return (
    <div>
      <div className="flex min-h-[48px] items-center gap-2 rounded-lg border border-input bg-card px-3 focus-within:border-ring focus-within:ring-1 focus-within:ring-ring sm:min-h-0">
        <MdSearch className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
        <input
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="min-w-0 flex-1 bg-transparent py-2.5 text-base text-foreground placeholder-muted-foreground focus:outline-none sm:text-sm"
        />
      </div>
      {count !== undefined && (
        <p className="mt-2 text-xs text-muted-foreground">{count} skills found</p>
      )}
    </div>
  );
}
