'use client';

import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { CommunityRole, Membership, Paginated } from '../lib/types';
import { useToast } from './toast';

interface MemberTableProps {
  communityId: string;
  canChangeRole: boolean;
  canRemove: boolean;
  currentUserId?: string;
}

const ROLES: CommunityRole[] = ['OWNER', 'MODERATOR', 'MEMBER'];

export function MemberTable({ communityId, canChangeRole, canRemove, currentUserId }: MemberTableProps) {
  const [members, setMembers] = useState<Membership[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { showToast } = useToast();

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const page = await api.get<Paginated<Membership>>(`/communities/${communityId}/members?pageSize=50`);
      setMembers(page.data);
    } catch {
      setError('Could not load members.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [communityId]);

  async function changeRole(userId: string, role: CommunityRole) {
    const previous = members;
    setMembers((prev) => prev.map((m) => (m.userId === userId ? { ...m, role } : m)));
    try {
      await api.patch(`/communities/${communityId}/members/${userId}`, { role });
      showToast('Role updated.', 'success');
    } catch (err: any) {
      setMembers(previous);
      showToast(err?.message ?? 'Could not update role.', 'error');
    }
  }

  async function removeMember(userId: string, name: string) {
    if (!confirm(`Remove ${name} from this community?`)) return;
    const previous = members;
    setMembers((prev) => prev.filter((m) => m.userId !== userId));
    try {
      await api.delete(`/communities/${communityId}/members/${userId}`);
      showToast('Member removed.', 'success');
    } catch (err: any) {
      setMembers(previous);
      showToast(err?.message ?? 'Could not remove member.', 'error');
    }
  }

  if (loading) return <div className="animate-pulse text-sm text-ink/50">Loading members…</div>;
  if (error)
    return (
      <div className="rounded-lg border border-danger/30 bg-red-50 p-4 text-sm text-danger">
        {error} <button onClick={load} className="underline">Retry</button>
      </div>
    );
  if (members.length === 0) return <p className="text-sm text-ink/60">No members yet.</p>;

  return (
    <table className="w-full text-left text-sm">
      <thead className="border-b border-ink/10 text-ink/50">
        <tr>
          <th className="py-2">Member</th>
          <th className="py-2">Role</th>
          {canRemove && <th className="py-2 text-right">Actions</th>}
        </tr>
      </thead>
      <tbody>
        {members.map((m) => (
          <tr key={m.id} className="border-b border-ink/5">
            <td className="py-2">
              {m.user?.displayName}
              {m.userId === currentUserId && <span className="text-ink/40"> (you)</span>}
            </td>
            <td className="py-2">
              {canChangeRole && m.userId !== currentUserId ? (
                <label>
                  <span className="sr-only">Role for {m.user?.displayName}</span>
                  <select
                    value={m.role}
                    onChange={(e) => changeRole(m.userId, e.target.value as CommunityRole)}
                    className="rounded-md border border-ink/15 px-2 py-1"
                  >
                    {ROLES.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                m.role
              )}
            </td>
            {canRemove && (
              <td className="py-2 text-right">
                <button
                  onClick={() => removeMember(m.userId, m.user?.displayName ?? 'this member')}
                  className="text-danger hover:underline"
                >
                  Remove
                </button>
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
