import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../common/guards/optional-jwt-auth.guard';
import { PermissionGuard } from '../common/guards/permission.guard';
import { CreateEventDto } from './dto/create-event.dto';
import { RsvpDto } from './dto/rsvp.dto';
import { UpdateEventDto } from './dto/update-event.dto';
import { EventsService } from './events.service';

@Controller()
export class EventsController {
  constructor(private eventsService: EventsService) {}

  @UseGuards(OptionalJwtAuthGuard, PermissionGuard)
  @RequirePermission('community:view:public')
  @Get('communities/:communityId/events')
  list(@Param('communityId', ParseUUIDPipe) communityId: string, @Query('filter') filter: 'upcoming' | 'past') {
    return this.eventsService.listForCommunity(communityId, filter);
  }

  @UseGuards(JwtAuthGuard, PermissionGuard)
  @RequirePermission('event:manage')
  @Post('communities/:communityId/events')
  create(@Param('communityId', ParseUUIDPipe) communityId: string, @CurrentUser() user: { id: string }, @Body() dto: CreateEventDto) {
    return this.eventsService.create(communityId, user.id, dto);
  }

  @UseGuards(OptionalJwtAuthGuard, PermissionGuard)
  @RequirePermission('community:view:public')
  @Get('events/:id')
  getById(@Param('id', ParseUUIDPipe) id: string) {
    return this.eventsService.getById(id);
  }

  @UseGuards(JwtAuthGuard, PermissionGuard)
  @RequirePermission('event:manage')
  @Patch('events/:id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateEventDto) {
    return this.eventsService.update(id, dto);
  }

  @UseGuards(JwtAuthGuard, PermissionGuard)
  @RequirePermission('event:manage')
  @Delete('events/:id')
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.eventsService.remove(id);
  }

  @UseGuards(JwtAuthGuard, PermissionGuard)
  @RequirePermission('event:rsvp')
  @Post('events/:id/rsvp')
  rsvp(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: { id: string }, @Body() dto: RsvpDto) {
    return this.eventsService.rsvp(id, user.id, dto.status);
  }
}
