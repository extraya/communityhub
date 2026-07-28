import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { CommunityRole } from '@prisma/client';
import { Request } from 'express';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../common/guards/optional-jwt-auth.guard';
import { PermissionGuard } from '../common/guards/permission.guard';
import { EffectiveRole, roleHasPermission } from '../common/permissions';
import { PrismaService } from '../prisma/prisma.service';
import { CommunitiesService } from './communities.service';
import { CreateCommunityDto } from './dto/create-community.dto';
import { UpdateCommunityDto } from './dto/update-community.dto';
import { UpdateMemberRoleDto } from './dto/update-member-role.dto';

@Controller('communities')
export class CommunitiesController {
  constructor(private communitiesService: CommunitiesService, private prisma: PrismaService) {}

  // Used for the two membership actions where permission depends on WHO the
  // target is (self-join / self-leave need no special permission; acting on
  // someone else does), so they can't be expressed as a single static
  // @RequirePermission on the route.
  private async effectiveRole(communityId: string, userId?: string): Promise<EffectiveRole> {
    if (!userId) return 'NONE';
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (user?.globalRole === 'PLATFORM_ADMIN') return 'PLATFORM_ADMIN';
    const membership = await this.prisma.membership.findUnique({
      where: { userId_communityId: { userId, communityId } },
    });
    return (membership?.role as EffectiveRole) ?? 'NONE';
  }

  @UseGuards(OptionalJwtAuthGuard)
  @Get()
  list(@Query('search') search: string, @Query('page') page: string, @Query('pageSize') pageSize: string, @Req() req: Request) {
    const user = (req as any).user;
    return this.communitiesService.list({
      search,
      page: Number(page) || 1,
      pageSize: Math.min(Number(pageSize) || 20, 50),
      userId: user?.id,
    });
  }

  @UseGuards(JwtAuthGuard)
  @Post()
  create(@CurrentUser() user: { id: string }, @Body() dto: CreateCommunityDto) {
    return this.communitiesService.create(user.id, dto);
  }

  @UseGuards(OptionalJwtAuthGuard)
  @Get(':slug')
  getBySlug(@Param('slug') slug: string, @Req() req: Request) {
    const user = (req as any).user;
    return this.communitiesService.getBySlug(slug, user?.id);
  }

  @UseGuards(JwtAuthGuard, PermissionGuard)
  @RequirePermission('community:update')
  @Patch(':id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCommunityDto) {
    return this.communitiesService.update(id, dto);
  }

  @UseGuards(JwtAuthGuard, PermissionGuard)
  @RequirePermission('community:delete')
  @Delete(':id')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.communitiesService.remove(id);
  }

  @UseGuards(JwtAuthGuard, PermissionGuard)
  @RequirePermission('community:view:private')
  @Get(':id/members')
  listMembers(
    @Param('id', ParseUUIDPipe) id: string,
    @Query('role') role: CommunityRole,
    @Query('page') page: string,
    @Query('pageSize') pageSize: string,
  ) {
    return this.communitiesService.listMembers(id, {
      role,
      page: Number(page) || 1,
      pageSize: Math.min(Number(pageSize) || 20, 50),
    });
  }

  @UseGuards(JwtAuthGuard)
  @Post(':id/members')
  async addMember(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: { id: string },
    @Body('userId') targetUserId: string,
  ) {
    const target = targetUserId ?? user.id;
    if (target !== user.id) {
      const role = await this.effectiveRole(id, user.id);
      if (!roleHasPermission(role, 'member:invite')) {
        throw new ForbiddenException('You do not have permission to invite members.');
      }
    }
    return this.communitiesService.addMember(id, user.id, target);
  }

  @UseGuards(JwtAuthGuard, PermissionGuard)
  @RequirePermission('member:change-role')
  @Patch(':id/members/:userId')
  updateMemberRole(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @CurrentUser() user: { id: string },
    @Body() dto: UpdateMemberRoleDto,
  ) {
    return this.communitiesService.updateMemberRole(id, user.id, userId, dto.role);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':id/members/:userId')
  async removeMember(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @CurrentUser() user: { id: string },
  ) {
    const isSelfLeave = userId === user.id;
    if (!isSelfLeave) {
      const role = await this.effectiveRole(id, user.id);
      if (!roleHasPermission(role, 'member:remove')) {
        throw new ForbiddenException('You do not have permission to remove members.');
      }
    }
    return this.communitiesService.removeMember(id, user.id, userId, isSelfLeave);
  }
}
