import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, RsvpStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateEventDto } from './dto/create-event.dto';
import { UpdateEventDto } from './dto/update-event.dto';

@Injectable()
export class EventsService {
  constructor(private prisma: PrismaService) {}

  async listForCommunity(communityId: string, filter: 'upcoming' | 'past' | undefined) {
    const now = new Date();
    const where = {
      communityId,
      ...(filter === 'upcoming' ? { startsAt: { gte: now } } : {}),
      ...(filter === 'past' ? { startsAt: { lt: now } } : {}),
    };
    return this.prisma.event.findMany({ where, orderBy: { startsAt: filter === 'past' ? 'desc' : 'asc' } });
  }

  async getById(id: string) {
    const event = await this.prisma.event.findUnique({
      where: { id },
      include: { rsvps: { select: { userId: true, status: true } } },
    });
    if (!event) throw new NotFoundException('Event not found.');
    return event;
  }

  async create(communityId: string, createdById: string, dto: CreateEventDto) {
    return this.prisma.event.create({
      data: {
        communityId,
        createdById,
        title: dto.title,
        description: dto.description,
        startsAt: new Date(dto.startsAt),
        location: dto.location,
        capacity: dto.capacity,
      },
    });
  }

  async update(id: string, dto: UpdateEventDto) {
    const event = await this.prisma.event.findUnique({ where: { id } });
    if (!event) throw new NotFoundException('Event not found.');
    return this.prisma.event.update({
      where: { id },
      data: { ...dto, startsAt: dto.startsAt ? new Date(dto.startsAt) : undefined },
    });
  }

  async remove(id: string) {
    const event = await this.prisma.event.findUnique({ where: { id } });
    if (!event) throw new NotFoundException('Event not found.');
    await this.prisma.event.delete({ where: { id } });
    return { success: true };
  }

  // Race safety: capacity is enforced with a single conditional UPDATE
  // (`UPDATE events SET going_count = going_count + 1 WHERE id = ? AND
  // going_count < capacity`) wrapped in a transaction alongside the RSVP
  // upsert. Postgres serialises concurrent UPDATEs to the same row, so even
  // if two requests race to take the last spot, only one `updateMany` call
  // can see `goingCount < capacity` still true and succeed - the other gets
  // `count: 0` and is rejected with 409, with no lost updates and no need
  // for an explicit SELECT ... FOR UPDATE.
  async rsvp(eventId: string, userId: string, status: RsvpStatus) {
    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const event = await tx.event.findUnique({ where: { id: eventId } });
      if (!event) throw new NotFoundException('Event not found.');

      const existing = await tx.eventRsvp.findUnique({
        where: { eventId_userId: { eventId, userId } },
      });

      const wasGoing = existing?.status === RsvpStatus.GOING;
      const willBeGoing = status === RsvpStatus.GOING;

      if (!wasGoing && willBeGoing) {
        const claimed = await tx.event.updateMany({
          where: { id: eventId, goingCount: { lt: event.capacity } },
          data: { goingCount: { increment: 1 } },
        });
        if (claimed.count === 0) {
          throw new ConflictException('This event is at capacity.');
        }
      } else if (wasGoing && !willBeGoing) {
        await tx.event.update({ where: { id: eventId }, data: { goingCount: { decrement: 1 } } });
      }

      return tx.eventRsvp.upsert({
        where: { eventId_userId: { eventId, userId } },
        create: { eventId, userId, status },
        update: { status },
      });
    });
  }
}