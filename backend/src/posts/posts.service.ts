import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';

const POST_AUTHOR_SELECT = {
  id: true,
  communityId: true,
  title: true,
  body: true,
  createdAt: true,
  updatedAt: true,
  author: { select: { id: true, displayName: true, avatarUrl: true } },
} as const;

@Injectable()
export class PostsService {
  constructor(private prisma: PrismaService) {}

  // Cursor pagination on (createdAt, id): a single findMany with `include`
  // returns author data alongside each post, so the feed never issues a
  // separate author query per post.
  async listForCommunity(communityId: string, params: { cursor?: string; limit: number }) {
    const { cursor, limit } = params;

    const posts = await this.prisma.post.findMany({
      where: { communityId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: POST_AUTHOR_SELECT,
    });

    const hasMore = posts.length > limit;
    const page = hasMore ? posts.slice(0, limit) : posts;

    return {
      data: page,
      nextCursor: hasMore ? page[page.length - 1].id : null,
    };
  }

  async create(communityId: string, authorId: string, dto: CreatePostDto) {
    return this.prisma.post.create({
      data: { communityId, authorId, title: dto.title, body: dto.body },
      select: POST_AUTHOR_SELECT,
    });
  }

  async update(postId: string, dto: UpdatePostDto) {
    const post = await this.prisma.post.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException('Post not found.');
    return this.prisma.post.update({ where: { id: postId }, data: dto, select: POST_AUTHOR_SELECT });
  }

  async remove(postId: string) {
    const post = await this.prisma.post.findUnique({ where: { id: postId } });
    if (!post) throw new NotFoundException('Post not found.');
    await this.prisma.post.delete({ where: { id: postId } });
    return { success: true };
  }
}
