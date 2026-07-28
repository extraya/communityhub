'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { InfiniteFeed } from '../../../components/infinite-feed';
import { MemberTable } from '../../../components/member-table';
import { NavBar } from '../../../components/nav-bar';
import { useAuth } from '../../../lib/auth-context';
import { api, ApiError } from '../../../lib/api';
import { Community, CommunityEvent } from '../../../lib/types';
import { useToast } from '../../../components/toast';

type Tab = 'feed' | 'events' | 'members';

function EventsTab({ communityId, canManage }: { communityId: string; canManage: boolean }) {
  const [events, setEvents] = useState<CommunityEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    api
      .get<CommunityEvent[]>(`/communities/${communityId}/events?filter=upcoming`)
      .then(setEvents)
      .catch(() => setError('Could not load events.'))
      .finally(() => setLoading(false));
  }, [communityId]);

  if (loading) return <div className="animate-pulse text-sm text-ink/50">Loading events…</div>;
  if (error) return <div className="rounded-lg border border-danger/30 bg-red-50 p-4 text-sm text-danger">{error}</div>;
  if (events.length === 0)
    return (
      <div className="rounded-lg border border-dashed border-ink/20 p-8 text-center text-sm text-ink/60">
        No upcoming events. {canManage ? 'Create one to get people together.' : 'Check back soon.'}
      </div>
    );

  return (
    <ul className="flex flex-col gap-3">
      {events.map((e) => (
        <li key={e.id}>
          <Link
            href={`/events/${e.id}`}
            className="flex items-center justify-between rounded-lg border border-ink/10 bg-white p-4 hover:border-accent/40"
          >
            <div>
              <h3 className="font-display text-lg">{e.title}</h3>
              <p className="text-sm text-ink/60">
                {new Date(e.startsAt).toLocaleString()} {e.location ? `· ${e.location}` : ''}
              </p>
            </div>
            <span className="text-sm text-ink/50">
              {e.goingCount}/{e.capacity} going
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function CommunityDetailInner({ slug }: { slug: string }) {
  const { user, membershipFor } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const tab = (searchParams.get('tab') as Tab) ?? 'feed';
  const { showToast } = useToast();

  const [community, setCommunity] = useState<Community | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    setLoading(true);
    setNotFound(false);
    api
      .get<Community>(`/communities/${slug}`)
      .then(setCommunity)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 404) setNotFound(true);
      })
      .finally(() => setLoading(false));
  }, [slug]);

  function setTab(next: Tab) {
    const params = new URLSearchParams(searchParams.toString());
    params.set('tab', next);
    router.replace(`?${params.toString()}`);
  }

  if (loading) return <div className="animate-pulse text-sm text-ink/50">Loading community…</div>;
  if (notFound)
    return (
      <div className="rounded-lg border border-dashed border-ink/20 p-8 text-center text-sm text-ink/60">
        This community doesn't exist, or you don't have access to it.
      </div>
    );
  if (!community) return null;

  const membership = membershipFor(community.id);
  const role = membership?.role;
  const isOwnerOrMod = role === 'OWNER' || role === 'MODERATOR';
  const isOwner = role === 'OWNER';
  const isMember = Boolean(role);

  async function joinCommunity() {
    setJoining(true);
    try {
      await api.post(`/communities/${community!.id}/members`, {});
      showToast('Joined the community.', 'success');
      window.location.reload();
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Could not join.', 'error');
    } finally {
      setJoining(false);
    }
  }

  return (
    <div>
      <NavBar />
      <header className="mb-6">
        <div className="flex items-center justify-between">
          <h1 className="font-display text-2xl">{community.name}</h1>
          {user && !isMember && (
            <button
              onClick={joinCommunity}
              disabled={joining || community.isPrivate}
              title={community.isPrivate ? 'This community is private; you need an invitation.' : undefined}
              className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent/90 disabled:opacity-50"
            >
              {community.isPrivate ? 'Invite only' : joining ? 'Joining…' : 'Join community'}
            </button>
          )}
        </div>
        {community.description && <p className="mt-1 text-sm text-ink/70">{community.description}</p>}
      </header>

      <nav className="mb-6 flex gap-1 border-b border-ink/10" role="tablist">
        {(['feed', 'events', 'members'] as Tab[]).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`-mb-px border-b-2 px-4 py-2 text-sm capitalize ${
              tab === t ? 'border-accent text-accent' : 'border-transparent text-ink/60 hover:text-ink'
            }`}
          >
            {t}
          </button>
        ))}
      </nav>

      {tab === 'feed' && (
        <InfiniteFeed
          communityId={community.id}
          canCreate={isMember}
          canEditAny={isOwnerOrMod}
          canDeleteAny={isOwnerOrMod}
          currentUserId={user?.id}
        />
      )}
      {tab === 'events' && <EventsTab communityId={community.id} canManage={isOwnerOrMod} />}
      {tab === 'members' && (
        <MemberTable communityId={community.id} canChangeRole={isOwner} canRemove={isOwnerOrMod} currentUserId={user?.id} />
      )}
    </div>
  );
}

export default function CommunityDetailPage({ params }: { params: { slug: string } }) {
  return (
    <Suspense fallback={null}>
      <CommunityDetailInner slug={params.slug} />
    </Suspense>
  );
}
