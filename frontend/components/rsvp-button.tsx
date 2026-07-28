'use client';

import { useState } from 'react';
import { api, ApiError } from '../lib/api';
import { RsvpStatus } from '../lib/types';
import { useToast } from './toast';

interface RsvpButtonProps {
  eventId: string;
  currentStatus?: RsvpStatus;
  goingCount: number;
  capacity: number;
  disabled?: boolean;
  onChange: (next: { status: RsvpStatus; goingCount: number }) => void;
}

export function RsvpButton({ eventId, currentStatus, goingCount, capacity, disabled, onChange }: RsvpButtonProps) {
  const [pending, setPending] = useState(false);
  const { showToast } = useToast();
  const isGoing = currentStatus === 'GOING';
  const isFull = goingCount >= capacity && !isGoing;

  async function toggleGoing() {
    if (pending || disabled) return;
    const nextStatus: RsvpStatus = isGoing ? 'NOT_GOING' : 'GOING';
    const previous = { status: currentStatus, goingCount };
    const optimisticGoingCount = isGoing ? goingCount - 1 : goingCount + 1;

    // Update instantly...
    onChange({ status: nextStatus, goingCount: optimisticGoingCount });
    setPending(true);

    try {
      await api.post(`/events/${eventId}/rsvp`, { status: nextStatus });
      showToast(isGoing ? "You're no longer going." : "You're going!", 'success');
    } catch (err) {
      // ...and roll back visibly if the server rejects it (e.g. capacity reached
      // by someone else between the click and the request landing).
      onChange({ status: previous.status as RsvpStatus, goingCount: previous.goingCount });
      const message = err instanceof ApiError ? err.message : 'Could not update your RSVP.';
      showToast(message, 'error');
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      onClick={toggleGoing}
      disabled={disabled || pending || (isFull && !isGoing)}
      aria-pressed={isGoing}
      className={`rounded-md px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50 ${
        isGoing ? 'border border-accent bg-accentSoft text-accent' : 'bg-accent text-white hover:bg-accent/90'
      }`}
    >
      {isGoing ? "✓ Going" : isFull ? 'Event full' : pending ? 'Updating…' : 'RSVP: Going'}
    </button>
  );
}
