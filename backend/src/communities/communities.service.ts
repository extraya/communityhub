import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CommunityRole, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCommunityDto } from './dto/create-community.dto';
import { UpdateCommunityDto } from './dto/update-community.dto';

function slugify(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

@Injectable()
export class CommunitiesService {
  constructor(private prisma: PrismaService) {}

  async list(params: { search?: string; page: number; pageSize: number; userId?: string }) {
    const { search, page, pageSize, userId } = params;

    // Anonymous or non-member callers only ever see public communities.
    // Members additionally see the private communities they belong to.
    const visibility = userId
      ? { OR: [{ isPrivate: false }, { memberships: { some: { userId } } }] }
      : { isPrivate: false };

    const where = {
      AND: [visibility, search ? { name: { contains: search, mode: 'insensitive' as const } } : {}],
    };

    const [total, items] = await Promise.all([
      this.prisma.community.count({ where }),
      this.prisma.community.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          id: true,
          name: true,
          slug: true,
          description: true,
          coverImageUrl: true,
          isPrivate: true,
          createdAt: true,
          _count: { select: { memberships: true } },
        },
      }),
    ]);

    return {
      data: items,
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    };
  }

  async create(userId: string, dto: CreateCommunityDto) {
    let slug = slugify(dto.name);
    const existing = await this.prisma.community.findUnique({ where: { slug } });
    if (existing) slug = `${slug}-${Math.random().toString(36).slice(2, 7)}`;

    return this.prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const community = await tx.community.create({
        data: {
          name: dto.name,
          slug,
          description: dto.description,
          coverImageUrl: dto.coverImageUrl,
          isPrivate: dto.isPrivate ?? false,
        },
      });
      // Creator automatically becomes Owner.
      await tx.membership.create({
        data: { userId, communityId: community.id, role: CommunityRole.OWNER },
      });
      return community;
    });
  }

  async getBySlug(slug: string, userId?: string) {
    const community = await this.prisma.community.findUnique({ where: { slug } });
    if (!community) throw new NotFoundException('Community not found.');

    if (community.isPrivate) {
      const isMember = userId
        ? await this.prisma.membership.findUnique({
            where: { userId_communityId: { userId, communityId: community.id } },
          })
        : null;
      if (!isMember) throw new NotFoundException('Community not found.');
    }

    return community;
  }

  async update(id: string, dto: UpdateCommunityDto) {
    const community = await this.prisma.community.findUnique({ where: { id } });
    if (!community) throw new NotFoundException('Community not found.');
    return this.prisma.community.update({ where: { id }, data: dto });
  }

  async remove(id: string) {
    const community = await this.prisma.community.findUnique({ where: { id } });
    if (!community) throw new NotFoundException('Community not found.');
    // Cascade deletes on Membership/Post/Event/EventRsvp (declared in schema.prisma)
    // guarantee this never orphans child rows.
    await this.prisma.community.delete({ where: { id } });
    return { success: true };
  }

  async listMembers(communityId: string, params: { role?: CommunityRole; page: number; pageSize: number }) {
    const { role, page, pageSize } = params;
    const where = { communityId, ...(role ? { role } : {}) };

    const [total, items] = await Promise.all([
      this.prisma.membership.count({ where }),
      this.prisma.membership.findMany({
        where,
        orderBy: { joinedAt: 'asc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { user: { select: { id: true, displayName: true, avatarUrl: true, email: true } } },
      }),
    ]);

    return {
      data: items,
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    };
  }

  // Self-join on a public community, or an invite by a moderator/owner (any
  // community, enforced by the controller's @RequirePermission check before
  // this runs for the "inviting someone else" case).
  async addMember(communityId: string, actingUserId: string, targetUserId: string) {
    const community = await this.prisma.community.findUnique({ where: { id: communityId } });
    if (!community) throw new NotFoundException('Community not found.');

    const isSelfJoin = actingUserId === targetUserId;
    if (isSelfJoin && community.isPrivate) {
      throw new ForbiddenException('This community is private; you need an invitation to join.');
    }

    const existing = await this.prisma.membership.findUnique({
      where: { userId_communityId: { userId: targetUserId, communityId } },
    });
    if (existing) throw new ConflictException('That user is already a member of this community.');

    return this.prisma.membership.create({
      data: { userId: targetUserId, communityId, role: CommunityRole.MEMBER },
    });
  }

  async updateMemberRole(communityId: string, actingUserId: string, targetUserId: string, role: CommunityRole) {
    if (actingUserId === targetUserId) {
      throw new ForbiddenException('You cannot change your own role.');
    }

    const membership = await this.prisma.membership.findUnique({
      where: { userId_communityId: { userId: targetUserId, communityId } },
    });
    if (!membership) throw new NotFoundException('That user is not a member of this community.');

    // Rule: a community must always retain at least one Owner.
    if (membership.role === CommunityRole.OWNER && role !== CommunityRole.OWNER) {
      const ownerCount = await this.prisma.membership.count({
        where: { communityId, role: CommunityRole.OWNER },
      });
      if (ownerCount <= 1) {
        throw new BadRequestException('A community must always retain at least one Owner.');
      }
    }

    return this.prisma.membership.update({ where: { id: membership.id }, data: { role } });
  }

  async removeMember(communityId: string, actingUserId: string, targetUserId: string, isSelfLeave: boolean) {
    const membership = await this.prisma.membership.findUnique({
      where: { userId_communityId: { userId: targetUserId, communityId } },
    });
    if (!membership) throw new NotFoundException('That user is not a member of this community.');

    // Rule: the last Owner cannot leave or be demoted/removed.
    if (membership.role === CommunityRole.OWNER) {
      const ownerCount = await this.prisma.membership.count({
        where: { communityId, role: CommunityRole.OWNER },
      });
      if (ownerCount <= 1) {
        throw new BadRequestException(
          isSelfLeave
            ? 'You are the last Owner and cannot leave. Promote another member first.'
            : 'The last Owner cannot be removed. Promote another member first.',
        );
      }
    }

    await this.prisma.membership.delete({ where: { id: membership.id } });
    return { success: true };
  }
}