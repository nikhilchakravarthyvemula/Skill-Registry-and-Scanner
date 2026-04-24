'use client';

const CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'ai', label: 'AI & Dev' },
  { id: 'testing', label: 'Testing' },
  { id: 'docs', label: 'Documentation' },
  { id: 'utils', label: 'Utilities' },
  { id: 'devops', label: 'DevOps' },
];

interface CategoryFiltersProps {
  active: string;
  onSelect: (id: string) => void;
}

export function CategoryFilters({ active, onSelect }: CategoryFiltersProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {CATEGORIES.map((cat) => (
        <button
          key={cat.id}
          onClick={() => onSelect(cat.id)}
          className={`min-h-[44px] rounded-full px-4 py-2 text-sm transition-colors sm:min-h-0 sm:py-1.5 ${
            active === cat.id
              ? 'bg-primary text-primary-foreground'
              : 'bg-muted text-muted-foreground hover:bg-accent hover:text-accent-foreground'
          }`}
        >
          {cat.label}
        </button>
      ))}
    </div>
  );
}
