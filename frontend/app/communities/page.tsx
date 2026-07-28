'use client';

import Link from 'next/link';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { CommunityFormModal } from '../../components/community-form-modal';
import { NavBar } from '../../components/nav-bar';
import { SearchFilterBar } from '../../components/search-filter-bar';
import { useAuth } from '../../lib/auth-context';
import { api } from '../../lib/api';
import { Community, Paginated } from '../../lib/types';
import { useSearchParams } from 'next/navigation';

function CommunityListInner() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const search = searchParams.get('search') ?? '';

  const [communities, setCommunities] = useState<Community[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const query = new URLSearchParams({ pageSize: '20', ...(search ? { search } : {}) });
      const page = await api.get<Paginated<Community>>(`/communities?${query.toString()}`);
      setCommunities(page.data);
    } catch {
      setError('Could not load communities. Check your connection and try again.');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div>
      <NavBar />
      <div className="mb-6 flex items-center justify-between gap-4">
        <h1 className="font-display text-2xl">Communities</h1>
        {user && (
          <button
            onClick={() => setShowCreate(true)}
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent/90"
          >
            New community
          </button>
        )}
      </div>

      <div className="mb-6 max-w-sm">
        <SearchFilterBar placeholder="Search communities by name..." />
      </div>

      {loading && (
        <div className="flex flex-col gap-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-lg border border-ink/10 bg-white" />
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="rounded-lg border border-danger/30 bg-red-50 p-4 text-sm text-danger">
          {error}{' '}
          <button onClick={load} className="underline">
            Retry
          </button>
        </div>
      )}

      {!loading && !error && communities.length === 0 && (
        <div className="rounded-lg border border-dashed border-ink/20 p-8 text-center text-sm text-ink/60">
          {search ? `No communities match "${search}".` : 'No communities yet. Create the first one.'}
        </div>
      )}

      {!loading && !error && communities.length > 0 && (
        <ul className="flex flex-col gap-3">
          {communities.map((c) => (
            <li key={c.id}>
              <Link
                href={`/communities/${c.slug}`}
                className="block rounded-lg border border-ink/10 bg-white p-4 transition hover:border-accent/40"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg">{c.name}</h2>
                  {c.isPrivate && (
                    <span className="rounded-full bg-ink/5 px-2 py-0.5 text-xs text-ink/60">Private</span>
                  )}
                </div>
                {c.description && <p className="mt-1 text-sm text-ink/70">{c.description}</p>}
                <p className="mt-2 text-xs text-ink/40">{c._count?.memberships ?? 0} members</p>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <CommunityFormModal
        open={showCreate}
        onClose={() => setShowCreate(false)}
        onCreated={(created) => {
          setCommunities((prev) => [created, ...prev]);
          setShowCreate(false);
        }}
      />
    </div>
  );
}

export default function CommunityListPage() {
  return (
    <Suspense fallback={null}>
      <CommunityListInner />
    </Suspense>
  );
}
