import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../common/guards/optional-jwt-auth.guard';
import { PermissionGuard } from '../common/guards/permission.guard';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import { PostsService } from './posts.service';

@Controller()
export class PostsController {
  constructor(private postsService: PostsService) {}

  @UseGuards(OptionalJwtAuthGuard, PermissionGuard)
  @RequirePermission('community:view:public')
  @Get('communities/:communityId/posts')
  list(@Param('communityId', ParseUUIDPipe) communityId: string, @Query('cursor') cursor: string, @Query('limit') limit: string) {
    return this.postsService.listForCommunity(communityId, { cursor, limit: Math.min(Number(limit) || 20, 50) });
  }

  @UseGuards(JwtAuthGuard, PermissionGuard)
  @RequirePermission('post:create')
  @Post('communities/:communityId/posts')
  create(@Param('communityId', ParseUUIDPipe) communityId: string, @CurrentUser() user: { id: string }, @Body() dto: CreatePostDto) {
    return this.postsService.create(communityId, user.id, dto);
  }

  @UseGuards(JwtAuthGuard, PermissionGuard)
  @RequirePermission('post:edit:own')
  @Patch('posts/:id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdatePostDto) {
    return this.postsService.update(id, dto);
  }

  @UseGuards(JwtAuthGuard, PermissionGuard)
  @RequirePermission('post:delete:own')
  @Delete('posts/:id')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.postsService.remove(id);
  }
}
