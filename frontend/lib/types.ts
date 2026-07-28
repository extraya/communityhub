export type CommunityRole = 'OWNER' | 'MODERATOR' | 'MEMBER';
export type GlobalRole = 'USER' | 'PLATFORM_ADMIN';
export type RsvpStatus = 'GOING' | 'MAYBE' | 'NOT_GOING';

export interface User {
  id: string;
  email: string;
  displayName: string;
  avatarUrl?: string | null;
  globalRole: GlobalRole;
  memberships?: Membership[];
}

export interface Membership {
  id: string;
  userId: string;
  communityId: string;
  role: CommunityRole;
  joinedAt: string;
  community?: { id: string; name: string; slug: string };
  user?: { id: string; displayName: string; avatarUrl?: string | null; email: string };
}

export interface Community {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  coverImageUrl?: string | null;
  isPrivate: boolean;
  createdAt: string;
  _count?: { memberships: number };
}

export interface Post {
  id: string;
  communityId: string;
  title: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  author: { id: string; displayName: string; avatarUrl?: string | null };
}

export interface CommunityEvent {
  id: string;
  communityId: string;
  createdById: string;
  title: string;
  description?: string | null;
  startsAt: string;
  location?: string | null;
  capacity: number;
  goingCount: number;
  rsvps?: { userId: string; status: RsvpStatus }[];
}

export interface Paginated<T> {
  data: T[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

export interface CursorPage<T> {
  data: T[];
  nextCursor: string | null;
}
