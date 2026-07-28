'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';

interface SearchFilterBarProps {
  placeholder?: string;
  roleOptions?: { value: string; label: string }[];
}

// Debounces the search input, then pushes it into the URL query string (?search=...&role=...)
// so the exact view is shareable and survives a page refresh.
export function SearchFilterBar({ placeholder = 'Search…', roleOptions }: SearchFilterBarProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') ?? '');

  useEffect(() => {
    const handle = setTimeout(() => {
      const params = new URLSearchParams(searchParams.toString());
      if (search) params.set('search', search);
      else params.delete('search');
      router.replace(`?${params.toString()}`, { scroll: false });
    }, 350);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  function setRole(role: string) {
    const params = new URLSearchParams(searchParams.toString());
    if (role) params.set('role', role);
    else params.delete('role');
    router.replace(`?${params.toString()}`, { scroll: false });
  }

  return (
    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
      <label className="flex-1">
        <span className="sr-only">Search</span>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={placeholder}
          className="w-full rounded-md border border-ink/15 bg-white px-3 py-2 text-sm focus:border-accent"
        />
      </label>
      {roleOptions && (
        <label className="sm:w-48">
          <span className="sr-only">Filter by role</span>
          <select
            defaultValue={searchParams.get('role') ?? ''}
            onChange={(e) => setRole(e.target.value)}
            className="w-full rounded-md border border-ink/15 bg-white px-3 py-2 text-sm focus:border-accent"
          >
            <option value="">All roles</option>
            {roleOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
