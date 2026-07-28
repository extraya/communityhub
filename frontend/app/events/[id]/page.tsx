'use client';

import { useEffect, useState } from 'react';
import { NavBar } from '../../../components/nav-bar';
import { RsvpButton } from '../../../components/rsvp-button';
import { useAuth } from '../../../lib/auth-context';
import { api, ApiError } from '../../../lib/api';
import { CommunityEvent, RsvpStatus } from '../../../lib/types';
import { useToast } from '../../../components/toast';

export default function EventDetailPage({ params }: { params: { id: string } }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [event, setEvent] = useState<CommunityEvent | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  function load() {
    setLoading(true);
    setError(null);
    api
      .get<CommunityEvent>(`/events/${params.id}`)
      .then(setEvent)
      .catch(() => setError('Could not load this event.'))
      .finally(() => setLoading(false));
  }

  useEffect(load, [params.id]);

  if (loading) return <div className="animate-pulse p-6 text-sm text-ink/50">Loading event…</div>;
  if (error || !event)
    return (
      <div>
        <NavBar />
        <div className="rounded-lg border border-danger/30 bg-red-50 p-4 text-sm text-danger">
          {error ?? 'Event not found.'} <button onClick={load} className="underline">Retry</button>
        </div>
      </div>
    );

  const myRsvp = event.rsvps?.find((r) => r.userId === user?.id)?.status;

  return (
    <div>
      <NavBar />
      <article className="rounded-lg border border-ink/10 bg-white p-6">
        <h1 className="font-display text-2xl">{event.title}</h1>
        <p className="mt-1 text-sm text-ink/60">
          {new Date(event.startsAt).toLocaleString()} {event.location ? `· ${event.location}` : ''}
        </p>
        {event.description && <p className="mt-4 text-sm text-ink/80">{event.description}</p>}

        <div className="mt-6 flex items-center gap-4">
          {user ? (
            <RsvpButton
              eventId={event.id}
              currentStatus={myRsvp as RsvpStatus | undefined}
              goingCount={event.goingCount}
              capacity={event.capacity}
              onChange={({ status, goingCount }) =>
                setEvent((prev) =>
                  prev
                    ? {
                        ...prev,
                        goingCount,
                        rsvps: [
                          ...(prev.rsvps?.filter((r) => r.userId !== user.id) ?? []),
                          { userId: user.id, status },
                        ],
                      }
                    : prev,
                )
              }
            />
          ) : (
            <p className="text-sm text-ink/60">Log in to RSVP.</p>
          )}
          <span className="text-sm text-ink/50">
            {event.goingCount}/{event.capacity} spots taken
          </span>
        </div>
      </article>
    </div>
  );
}
