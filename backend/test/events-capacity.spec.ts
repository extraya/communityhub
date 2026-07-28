import { ConflictException } from '@nestjs/common';
import { RsvpStatus } from '@prisma/client';
import { EventsService } from '../src/events/events.service';

// A minimal in-memory stand-in for PrismaService. It reproduces the one
// property the real capacity mechanism depends on: `event.updateMany` only
// applies the increment if `goingCount < capacity` is still true *at the
// moment the update runs*, exactly like `UPDATE ... WHERE going_count <
// capacity` does atomically in Postgres. This lets us exercise
// EventsService.rsvp under concurrent-looking calls without a real database.
function createMockPrisma(capacity: number) {
  const event = { id: 'event-1', capacity, goingCount: 0 };
  const rsvps = new Map<string, { eventId: string; userId: string; status: RsvpStatus }>();

  const client = {
    event: {
      findUnique: async () => ({ ...event }),
      updateMany: async ({ where, data }: any) => {
        if (event.goingCount < where.goingCount.lt) {
          event.goingCount += data.goingCount.increment;
          return { count: 1 };
        }
        return { count: 0 };
      },
      update: async ({ data }: any) => {
        if (data.goingCount?.decrement) event.goingCount -= data.goingCount.decrement;
        return { ...event };
      },
    },
    eventRsvp: {
      findUnique: async ({ where }: any) => rsvps.get(where.eventId_userId.userId) ?? null,
      upsert: async ({ where, create, update }: any) => {
        const key = where.eventId_userId.userId;
        const record = rsvps.has(key) ? { ...rsvps.get(key)!, ...update } : create;
        rsvps.set(key, record);
        return record;
      },
    },
    $transaction: async (fn: (tx: any) => Promise<any>) => fn(client),
  };

  return { client, event };
}

describe('EventsService.rsvp capacity enforcement', () => {
  it('rejects an RSVP once the event is at capacity', async () => {
    const { client } = createMockPrisma(1);
    const service = new EventsService(client as any);

    await service.rsvp('event-1', 'user-a', RsvpStatus.GOING);
    await expect(service.rsvp('event-1', 'user-b', RsvpStatus.GOING)).rejects.toBeInstanceOf(ConflictException);
  });

  it('only admits exactly `capacity` GOING rsvps under concurrent requests', async () => {
    const { client, event } = createMockPrisma(3);
    const service = new EventsService(client as any);

    const attendees = Array.from({ length: 10 }, (_, i) => `user-${i}`);
    const results = await Promise.allSettled(attendees.map((userId) => service.rsvp('event-1', userId, RsvpStatus.GOING)));

    const fulfilled = results.filter((r) => r.status === 'fulfilled');
    const rejected = results.filter((r) => r.status === 'rejected');

    expect(fulfilled).toHaveLength(3);
    expect(rejected).toHaveLength(7);
    expect(event.goingCount).toBe(3);
  });

  it('frees a slot when a GOING rsvp changes to NOT_GOING, allowing a new GOING rsvp', async () => {
    const { client } = createMockPrisma(1);
    const service = new EventsService(client as any);

    await service.rsvp('event-1', 'user-a', RsvpStatus.GOING);
    await service.rsvp('event-1', 'user-a', RsvpStatus.NOT_GOING);

    await expect(service.rsvp('event-1', 'user-b', RsvpStatus.GOING)).resolves.toMatchObject({
      userId: 'user-b',
      status: RsvpStatus.GOING,
    });
  });
});
