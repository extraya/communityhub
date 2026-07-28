import { CanActivate, ExecutionContext, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../prisma/prisma.service';
import { PERMISSION_KEY } from '../decorators/require-permission.decorator';
import { canActOnPost, EffectiveRole, roleHasPermission } from '../permissions';

// This guard is the ONLY place authorisation is decided. Controllers never
// inspect req.user.role themselves - they declare @RequirePermission(...) and
// this guard resolves community context (from :communityId, :id, or via the
// post/event being acted on), loads the caller's membership for that
// community, and evaluates it against the permission matrix.
@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(private reflector: Reflector, private prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const permission = this.reflector.get<string>(PERMISSION_KEY, context.getHandler());
    if (!permission) return true; // no @RequirePermission on this route

    const request = context.switchToHttp().getRequest();
    const user = request.user as { id: string; globalRole: string } | undefined;

    const communityId = await this.resolveCommunityId(request);
    if (!communityId) {
      throw new NotFoundException('Community not found.');
    }

    const community = await this.prisma.community.findUnique({ where: { id: communityId } });
    if (!community) {
      throw new NotFoundException('Community not found.');
    }

    let effectiveRole: EffectiveRole = 'NONE';
    let membership: { role: string } | null = null;

    if (user) {
      if (user.globalRole === 'PLATFORM_ADMIN') {
        effectiveRole = 'PLATFORM_ADMIN';
      } else {
        membership = await this.prisma.membership.findUnique({
          where: { userId_communityId: { userId: user.id, communityId } },
        });
        effectiveRole = (membership?.role as EffectiveRole) ?? 'NONE';
      }
    }

    // Private communities are invisible (404, not 403) to anyone without membership -
    // this deliberately avoids leaking the existence of private communities.
    if (community.isPrivate && effectiveRole === 'NONE') {
      throw new NotFoundException('Community not found.');
    }

    // "own" post permissions need to know whether the caller authored the item.
    if (permission === 'post:edit:own' || permission === 'post:delete:own') {
      const postId = request.params.postId ?? request.params.id;
      const post = await this.prisma.post.findUnique({ where: { id: postId } });
      if (!post || post.communityId !== communityId) {
        throw new NotFoundException('Post not found.');
      }
      const allowed = canActOnPost({
        role: effectiveRole,
        isAuthor: post.authorId === user?.id,
        action: permission === 'post:edit:own' ? 'edit' : 'delete',
      });
      if (!allowed) throw new ForbiddenException('You do not have permission to do that.');
      request.resolvedPost = post;
      return true;
    }

    if (!roleHasPermission(effectiveRole, permission as any)) {
      throw new ForbiddenException('You do not have permission to do that.');
    }

    request.effectiveRole = effectiveRole;
    request.membership = membership;
    request.community = community;
    return true;
  }

  // Community context can come from a direct :communityId / :id param, or -
  // for routes scoped to a post or event - by looking up that item's
  // communityId first.
  private async resolveCommunityId(request: any): Promise<string | null> {
    const params = request.params ?? {};

    if (params.communityId) return params.communityId;

    if (request.route?.path?.includes('/communities/:id') && params.id) {
      return params.id;
    }

    if (params.postId || (params.id && request.route?.path?.includes('/posts/'))) {
      const postId = params.postId ?? params.id;
      const post = await this.prisma.post.findUnique({ where: { id: postId } });
      return post?.communityId ?? null;
    }

    if (params.eventId || (params.id && request.route?.path?.includes('/events/'))) {
      const eventId = params.eventId ?? params.id;
      const event = await this.prisma.event.findUnique({ where: { id: eventId } });
      return event?.communityId ?? null;
    }

    return null;
  }
}
