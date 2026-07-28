import { canActOnPost, roleHasPermission } from '../src/common/permissions';

describe('permission matrix', () => {
  it('allows a Member to create posts but not manage events', () => {
    expect(roleHasPermission('MEMBER', 'post:create')).toBe(true);
    expect(roleHasPermission('MEMBER', 'event:manage')).toBe(false);
  });

  it('allows a Moderator to edit/delete any post but not delete the community', () => {
    expect(roleHasPermission('MODERATOR', 'post:edit:any')).toBe(true);
    expect(roleHasPermission('MODERATOR', 'post:delete:any')).toBe(true);
    expect(roleHasPermission('MODERATOR', 'community:delete')).toBe(false);
    expect(roleHasPermission('MODERATOR', 'member:change-role')).toBe(false);
  });

  it('only Owner and Platform Admin can change roles, update, or delete the community', () => {
    for (const perm of ['member:change-role', 'community:update', 'community:delete'] as const) {
      expect(roleHasPermission('OWNER', perm)).toBe(true);
      expect(roleHasPermission('PLATFORM_ADMIN', perm)).toBe(true);
      expect(roleHasPermission('MODERATOR', perm)).toBe(false);
      expect(roleHasPermission('MEMBER', perm)).toBe(false);
    }
  });

  it('a non-member can view public content but nothing else', () => {
    expect(roleHasPermission('NONE', 'community:view:public')).toBe(true);
    expect(roleHasPermission('NONE', 'community:view:private')).toBe(false);
    expect(roleHasPermission('NONE', 'post:create')).toBe(false);
    expect(roleHasPermission('NONE', 'event:rsvp')).toBe(false);
  });

  describe('canActOnPost ("own" permissions)', () => {
    it('lets a Member edit their own post but not someone else\'s', () => {
      expect(canActOnPost({ role: 'MEMBER', isAuthor: true, action: 'edit' })).toBe(true);
      expect(canActOnPost({ role: 'MEMBER', isAuthor: false, action: 'edit' })).toBe(false);
    });

    it('lets a Moderator edit/delete any post regardless of authorship', () => {
      expect(canActOnPost({ role: 'MODERATOR', isAuthor: false, action: 'edit' })).toBe(true);
      expect(canActOnPost({ role: 'MODERATOR', isAuthor: false, action: 'delete' })).toBe(true);
    });

    it('blocks a non-member entirely, even on a post they somehow authored', () => {
      expect(canActOnPost({ role: 'NONE', isAuthor: true, action: 'delete' })).toBe(false);
    });
  });
});
