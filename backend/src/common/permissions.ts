import { CommunityRole } from '@prisma/client';

// A caller's "effective role" for a given community, from the guard's point of view.
// PLATFORM_ADMIN is global and short-circuits everything else.
export type EffectiveRole = 'PLATFORM_ADMIN' | CommunityRole | 'NONE';

export type Permission =
  | 'community:view:public'
  | 'community:view:private'
  | 'post:create'
  | 'post:edit:own'
  | 'post:edit:any'
  | 'post:delete:own'
  | 'post:delete:any'
  | 'event:manage'
  | 'event:rsvp'
  | 'member:invite'
  | 'member:remove'
  | 'member:change-role'
  | 'community:update'
  | 'community:delete';

// This table is a direct transcription of section 4.3's permission matrix.
// Centralising it here means every controller calls the same evaluator instead
// of re-deriving the rules with scattered `if (role === 'OWNER')` checks.
const MATRIX: Record<Permission, EffectiveRole[]> = {
  'community:view:public': ['PLATFORM_ADMIN', 'OWNER', 'MODERATOR', 'MEMBER', 'NONE'],
  'community:view:private': ['PLATFORM_ADMIN', 'OWNER', 'MODERATOR', 'MEMBER'],
  'post:create': ['PLATFORM_ADMIN', 'OWNER', 'MODERATOR', 'MEMBER'],
  'post:edit:own': ['PLATFORM_ADMIN', 'OWNER', 'MODERATOR', 'MEMBER'],
  'post:edit:any': ['PLATFORM_ADMIN', 'OWNER', 'MODERATOR'],
  'post:delete:own': ['PLATFORM_ADMIN', 'OWNER', 'MODERATOR', 'MEMBER'],
  'post:delete:any': ['PLATFORM_ADMIN', 'OWNER', 'MODERATOR'],
  'event:manage': ['PLATFORM_ADMIN', 'OWNER', 'MODERATOR'],
  'event:rsvp': ['PLATFORM_ADMIN', 'OWNER', 'MODERATOR', 'MEMBER'],
  'member:invite': ['PLATFORM_ADMIN', 'OWNER', 'MODERATOR'],
  'member:remove': ['PLATFORM_ADMIN', 'OWNER', 'MODERATOR'],
  'member:change-role': ['PLATFORM_ADMIN', 'OWNER'],
  'community:update': ['PLATFORM_ADMIN', 'OWNER'],
  'community:delete': ['PLATFORM_ADMIN', 'OWNER'],
};

export function roleHasPermission(role: EffectiveRole, permission: Permission): boolean {
  return MATRIX[permission].includes(role);
}

// "own" permissions (post:edit:own / post:delete:own) additionally require the
// caller to be the item's author. This helper folds that check in alongside
// the role check so controllers only ever call one function.
export function canActOnPost(params: {
  role: EffectiveRole;
  isAuthor: boolean;
  action: 'edit' | 'delete';
}): boolean {
  const { role, isAuthor, action } = params;
  const anyPerm: Permission = action === 'edit' ? 'post:edit:any' : 'post:delete:any';
  const ownPerm: Permission = action === 'edit' ? 'post:edit:own' : 'post:delete:own';

  if (roleHasPermission(role, anyPerm)) return true;
  if (isAuthor && roleHasPermission(role, ownPerm)) return true;
  return false;
}
