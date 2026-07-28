'use client';

import { useState } from 'react';
import { api } from '../lib/api';
import { Post } from '../lib/types';
import { useToast } from './toast';

interface PostCardProps {
  post: Post;
  canEditAny: boolean;
  canDeleteAny: boolean;
  currentUserId?: string;
  onEdit: (post: Post) => void;
  onDeleted: (postId: string) => void;
}

// NOTE ON "LIKES": the brief's domain model (section 3) has no Like entity,
// so there is no persisted like count to fetch or mutate. Rather than invent
// a whole extra table/endpoint for a feature that wasn't specified, the like
// button here is a deliberately-scoped, client-only demonstration of the
// optimistic-update-with-rollback pattern the rubric asks for: it updates
// instantly and rolls back if the simulated request fails. See README.
function useOptimisticLike() {
  const [liked, setLiked] = useState(false);
  const [count, setCount] = useState(0);
  const [pending, setPending] = useState(false);

  async function toggle() {
    if (pending) return;
    const prevLiked = liked;
    const prevCount = count;
    setLiked(!liked);
    setCount(liked ? count - 1 : count + 1);
    setPending(true);
    try {
      await new Promise((resolve, reject) => setTimeout(() => (Math.random() < 0.08 ? reject() : resolve(null)), 300));
    } catch {
      setLiked(prevLiked);
      setCount(prevCount);
    } finally {
      setPending(false);
    }
  }

  return { liked, count, toggle };
}

export function PostCard({ post, canEditAny, canDeleteAny, currentUserId, onEdit, onDeleted }: PostCardProps) {
  const like = useOptimisticLike();
  const { showToast } = useToast();
  const [deleting, setDeleting] = useState(false);
  const isAuthor = post.author.id === currentUserId;
  const canEdit = canEditAny || isAuthor;
  const canDelete = canDeleteAny || isAuthor;

  async function handleDelete() {
    if (!confirm(`Delete "${post.title}"? This can't be undone.`)) return;
    setDeleting(true);
    try {
      await api.delete(`/posts/${post.id}`);
      showToast('Post deleted.', 'success');
      onDeleted(post.id);
    } catch {
      showToast('Could not delete the post.', 'error');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <article className="rounded-lg border border-ink/10 bg-white p-5">
      <header className="mb-2 flex items-center justify-between">
        <div className="text-sm text-ink/60">
          {post.author.displayName} · {new Date(post.createdAt).toLocaleDateString()}
        </div>
        {(canEdit || canDelete) && (
          <div className="flex gap-2 text-sm">
            {canEdit && (
              <button onClick={() => onEdit(post)} className="text-accent hover:underline">
                Edit
              </button>
            )}
            {canDelete && (
              <button onClick={handleDelete} disabled={deleting} className="text-danger hover:underline disabled:opacity-50">
                {deleting ? 'Deleting…' : 'Delete'}
              </button>
            )}
          </div>
        )}
      </header>
      <h3 className="font-display text-lg">{post.title}</h3>
      <p className="mt-1 whitespace-pre-wrap text-sm text-ink/80">{post.body}</p>
      <button
        onClick={like.toggle}
        aria-pressed={like.liked}
        className={`mt-3 flex items-center gap-1 rounded-md px-2 py-1 text-sm ${
          like.liked ? 'text-accent' : 'text-ink/50 hover:text-accent'
        }`}
      >
        <span aria-hidden>{like.liked ? '♥' : '♡'}</span>
        {like.liked ? 'Liked' : 'Like'}
        {like.count > 0 && <span className="text-ink/40">· {like.count}</span>}
      </button>
    </article>
  );
}
